import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Fake libsql client: a fixed schema answered by batch() (the shared
// snapshot) and by execute() (targeted fallback probes and DDL).
const fake = {
  objects: [] as string[],
  columns: {} as Record<string, string[]>,
  batchFails: false,
  batch: vi.fn(),
  execute: vi.fn(),
};

vi.mock("@libsql/client/web", () => ({ createClient: () => fake }));

function rows(values: Record<string, string>[]) {
  return { rows: values };
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("TURSO_DATABASE_URL", "libsql://test");
  fake.objects = ["recipe_attempts", "meal_plans"];
  fake.columns = { meal_plans: ["id", "cooked_at"], recipe_attempts: ["id"] };
  fake.batchFails = false;
  fake.batch.mockReset().mockImplementation(async () => {
    if (fake.batchFails) throw new Error("batch unsupported");
    return [
      rows(fake.objects.map((name) => ({ name }))),
      rows(
        Object.entries(fake.columns).flatMap(([tbl, cols]) => cols.map((col) => ({ tbl, col })))
      ),
    ];
  });
  fake.execute.mockReset().mockImplementation(async (stmt: string | { sql: string }) => {
    const sql = typeof stmt === "string" ? stmt : stmt.sql;
    const pragma = sql.match(/^PRAGMA table_info\((\w+)\)/);
    if (pragma) return rows((fake.columns[pragma[1]] ?? []).map((name) => ({ name })));
    if (sql.startsWith("SELECT name FROM sqlite_master")) {
      return rows(fake.objects.map((name) => ({ name })));
    }
    return rows([]);
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("ensure-schema probes", () => {
  it("adds the plate shape column to an existing recipe_plates table once", async () => {
    fake.objects.push("recipe_plates");
    fake.columns.recipe_plates = ["recipe_id", "plate", "photo_url", "offset_x", "offset_y", "zoom", "updated_at"];
    const schema = await import("./ensure-schema");
    await schema.ensureRecipePlatesTable();
    await schema.ensureRecipePlatesTable();
    const statements = fake.execute.mock.calls.map(([stmt]) => typeof stmt === "string" ? stmt : stmt.sql);
    expect(statements.filter((sql) => sql === "ALTER TABLE recipe_plates ADD COLUMN shape text")).toHaveLength(1);
    expect(statements.some((sql) => sql.startsWith("CREATE TABLE"))).toBe(false);
  });

  it("leaves recipe_plates alone when the shape column exists", async () => {
    fake.objects.push("recipe_plates");
    fake.columns.recipe_plates = ["recipe_id", "plate", "shape"];
    const schema = await import("./ensure-schema");
    await schema.ensureRecipePlatesTable();
    const statements = fake.execute.mock.calls.map(([stmt]) => typeof stmt === "string" ? stmt : stmt.sql);
    expect(statements.some((sql) => sql.startsWith("ALTER") || sql.startsWith("CREATE"))).toBe(false);
  });

  it("skips baby DDL when both tables and indexes exist", async () => {
    fake.objects.push("baby_profiles", "baby_foods", "baby_profiles_user_id_idx", "baby_foods_baby_profile_id_idx");
    const schema = await import("./ensure-schema");
    await schema.ensureBabyFoodsTables();
    await schema.ensureBabyFoodsTables();
    expect(fake.batch).toHaveBeenCalledTimes(1);
    expect(fake.execute).not.toHaveBeenCalled();
  });

  it("creates baby tables and indexes, including partially applied schemas", async () => {
    fake.objects.push("baby_profiles");
    const schema = await import("./ensure-schema");
    await schema.ensureBabyFoodsTables();
    const statements = fake.execute.mock.calls.map(([stmt]) => typeof stmt === "string" ? stmt : stmt.sql);
    expect(statements.filter((s) => s.startsWith("CREATE"))).toHaveLength(4);
    expect(statements.some((s) => s.includes("UNIQUE INDEX IF NOT EXISTS baby_profiles_user_id_idx"))).toBe(true);
    expect(statements.some((s) => s.includes("baby_foods_baby_profile_id_idx"))).toBe(true);
    await schema.ensureRecipeAttemptsTable();
    expect(fake.batch).toHaveBeenCalledTimes(2);
  });

  it("answers every ensure from one snapshot batch when the schema is current", async () => {
    const schema = await import("./ensure-schema");
    await Promise.all([schema.ensureMealPlanCookedAtColumn(), schema.ensureRecipeAttemptsTable()]);

    expect(fake.batch).toHaveBeenCalledTimes(1);
    expect(fake.execute).not.toHaveBeenCalled();
  });

  it("falls back to targeted probes when the snapshot batch fails", async () => {
    fake.batchFails = true;
    const schema = await import("./ensure-schema");
    await Promise.all([schema.ensureMealPlanCookedAtColumn(), schema.ensureRecipeAttemptsTable()]);

    const sql = fake.execute.mock.calls.map(([stmt]) => (typeof stmt === "string" ? stmt : stmt.sql));
    expect(sql.some((s) => s.startsWith("PRAGMA table_info(meal_plans)"))).toBe(true);
    expect(sql.some((s) => s.startsWith("SELECT name FROM sqlite_master"))).toBe(true);
    expect(sql.some((s) => /^(ALTER|CREATE)/.test(s))).toBe(false);
  });

  it("runs DDL for a missing column and re-reads the schema afterwards", async () => {
    fake.columns.meal_plans = ["id"];
    const schema = await import("./ensure-schema");
    await schema.ensureMealPlanCookedAtColumn();

    const sql = fake.execute.mock.calls.map(([stmt]) => (typeof stmt === "string" ? stmt : stmt.sql));
    expect(sql.some((s) => s.includes("ADD COLUMN cooked_at"))).toBe(true);

    await schema.ensureRecipeAttemptsTable();
    expect(fake.batch).toHaveBeenCalledTimes(2);
  });
});

describe("meal pilot production guard", () => {
  const ddl = () =>
    fake.execute.mock.calls.filter(([stmt]) => {
      const sql = typeof stmt === "string" ? stmt : stmt.sql;
      return /^(CREATE|ALTER)/.test(sql) && /meal_group|prepared_|meal_(confirmation|fresh|station|conflicts)|calendar_/.test(sql);
    });

  it("refuses to create meal pilot tables on a production deployment", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const schema = await import("./ensure-schema");

    await expect(schema.ensureMealPilotTables()).rejects.toThrow(/not approved for production/);
    expect(ddl()).toHaveLength(0);
  });

  it("creates them on previews", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const schema = await import("./ensure-schema");

    await schema.ensureMealPilotTables();
    expect(ddl().length).toBeGreaterThan(0);
  });

  it("creates them on production once the rollout is approved", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("MEAL_PILOT_SCHEMA_APPROVED", "true");
    const schema = await import("./ensure-schema");

    await schema.ensureMealPilotTables();
    expect(ddl().length).toBeGreaterThan(0);
  });

  it("adds users.token_version once, then costs no round trips", async () => {
    fake.columns.users = ["id", "email"];
    const schema = await import("./ensure-schema");
    await Promise.all([schema.ensureUserTokenVersionColumn(), schema.ensureUserTokenVersionColumn()]);

    const sql = fake.execute.mock.calls.map(([stmt]) => (typeof stmt === "string" ? stmt : stmt.sql));
    expect(sql.filter((s) => s.includes("ADD COLUMN token_version"))).toHaveLength(1);

    fake.batch.mockClear();
    fake.execute.mockClear();
    await schema.ensureUserTokenVersionColumn();
    expect(fake.batch).not.toHaveBeenCalled();
    expect(fake.execute).not.toHaveBeenCalled();
  });

  it("skips DDL when users.token_version already exists", async () => {
    fake.columns.users = ["id", "token_version"];
    const schema = await import("./ensure-schema");
    await schema.ensureUserTokenVersionColumn();
    expect(fake.execute).not.toHaveBeenCalled();
  });
});
