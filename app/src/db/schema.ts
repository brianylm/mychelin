import { sqliteTable, text, integer, real, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import { relations, sql } from "drizzle-orm";

// ─── Users ─────────────────────────────────────────────────
export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  avatarUrl: text("avatar_url"),
  authProvider: text("auth_provider").notNull().default("password"),
  googleSub: text("google_sub").unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  // Bumped to revoke every session (JWT "tv" claim must match). See lib/auth.ts.
  tokenVersion: integer("token_version").notNull().default(0),
  // Profile fields
  cookingSkillLevel: text("cooking_skill_level"), // "beginner" | "intermediate" | "advanced"
  householdSize: integer("household_size"),
  favoriteCuisines: text("favorite_cuisines"), // JSON stringified array
  dietaryRestrictions: text("dietary_restrictions"), // JSON stringified array
  onboardingCompleted: integer("onboarding_completed", { mode: "boolean" }).notNull().default(false),
  cookingGoal: text("cooking_goal"),
  cookingFrequency: text("cooking_frequency"),
  firstCaptureMode: text("first_capture_mode"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Password Reset Tokens ─────────────────────────────────
export const passwordResetTokens = sqliteTable("password_reset_tokens", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: text("expires_at").notNull(), // ISO string
  usedAt: text("used_at"), // ISO string, null until consumed
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Email Verification Tokens ─────────────────────────────
// One row per verification link sent. `email` is the address the link was
// sent to: a token only verifies the account while users.email still equals
// it. Raw tokens are never stored, only their SHA-256 hash.
export const emailVerificationTokens = sqliteTable(
  "email_verification_tokens",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    email: text("email").notNull(),
    expiresAt: text("expires_at").notNull(), // ISO string
    usedAt: text("used_at"), // ISO string, null until consumed or superseded
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (table) => [index("email_verification_tokens_user_id_idx").on(table.userId)]
);

// ─── Auth Rate Limits ──────────────────────────────────────
// Fixed-window rate limiter for auth endpoints. One row per rate-limit key
// (e.g. "login:1.2.3.4"). On each check, we either start a new window or
// increment the count within the existing window.
export const authRateLimits = sqliteTable("auth_rate_limits", {
  key: text("key").primaryKey(), // e.g. "login:1.2.3.4" or "forgot:bob@example.com"
  count: integer("count").notNull().default(0),
  windowStart: text("window_start").notNull(), // ISO string — start of current window
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Usage Events ──────────────────────────────────────────
// Internal, privacy-safe product analytics. Store event names and
// sanitized metadata only — never recipe text, prompts, transcripts,
// photos, family stories, or raw ingredient/step content.
export const usageEvents = sqliteTable("usage_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  eventName: text("event_name").notNull(),
  source: text("source"),
  recipeId: integer("recipe_id").references(() => recipes.id, { onDelete: "set null" }),
  bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
  mealPlanId: integer("meal_plan_id").references(() => mealPlans.id, { onDelete: "set null" }),
  properties: text("properties"), // JSON stringified sanitized event metadata
  path: text("path"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Notification Preferences ──────────────────────────────
export const notificationPreferences = sqliteTable("notification_preferences", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  weeklyCookingGoal: integer("weekly_cooking_goal").notNull().default(2),
  rhythmReminders: integer("rhythm_reminders", { mode: "boolean" }).notNull().default(true),
  mealReminders: integer("meal_reminders", { mode: "boolean" }).notNull().default(true),
  prepReminders: integer("prep_reminders", { mode: "boolean" }).notNull().default(true),
  reviewReminders: integer("review_reminders", { mode: "boolean" }).notNull().default(true),
  familyActivity: integer("family_activity", { mode: "boolean" }).notNull().default(true),
  reminderTime: text("reminder_time").notNull().default("18:00"),
  timezone: text("timezone").notNull().default("Asia/Singapore"),
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Web Push Subscriptions ────────────────────────────────
export const pushSubscriptions = sqliteTable("push_subscriptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  disabledAt: text("disabled_at"),
  lastSuccessAt: text("last_success_at"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Notification Jobs ─────────────────────────────────────
export const notificationJobs = sqliteTable("notification_jobs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  url: text("url").notNull().default("/app"),
  dueAt: text("due_at").notNull(),
  sentAt: text("sent_at"),
  canceledAt: text("canceled_at"),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});


// ─── Pilot Feedback ───────────────────────────────────────
export const pilotFeedback = sqliteTable("pilot_feedback", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  stage: text("stage").notNull(),
  rating: integer("rating"),
  comment: text("comment"),
  source: text("source"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Recipes ───────────────────────────────────────────────
export const recipes = sqliteTable("recipes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  // Draft vs active state for progressive capture. Drafts are tucked into a
  // separate sidebar section so quick-capture leftovers don't pollute the
  // main recipe list. Auto-promoted to "active" when the recipe has a title
  // and at least one ingredient or instruction.
  status: text("status").notNull().default("active"),
  description: text("description"),
  cuisine: text("cuisine"),
  yield: text("yield"), // e.g. "4 servings"
  prepTime: integer("prep_time"), // minutes
  cookTime: integer("cook_time"), // minutes
  story: text("story"), // family story / cultural context
  imageUrl: text("image_url"),
  isPublic: integer("is_public", { mode: "boolean" }).default(false),
  // Heritage / cultural context
  origin: text("origin"),              // e.g. "Clarke Quay", "Penang"
  dialect: text("dialect"),            // e.g. "Hokkien", "Teochew"
  occasion: text("occasion"),          // e.g. "Chinese New Year", "Everyday"
  familyMember: text("family_member"), // e.g. "Ah Ma", "Grandma Lim"
  generation: text("generation"),      // e.g. "Grandparent", "Great-grandparent"
  // Ratings
  authenticityRating: integer("authenticity_rating"), // 1-5 stars, nullable
  tasteRating: integer("taste_rating"),               // 1-5 stars, nullable
  nostalgiaRating: integer("nostalgia_rating"),       // 1-5 stars, nullable
  activeVersionId: integer("active_version_id"), // pointer to current best version
  forkedFrom: text("forked_from"),
  // Slice 3: recipe shared to the household. NULL = private. When set, any
  // member of a household the owner belongs to can READ it (title,
  // ingredients, steps) and run an ephemeral Cook With Me; only the owner
  // can mutate it. sharedToHouseholdBy records who shared it.
  sharedToHouseholdAt: text("shared_to_household_at"),
  sharedToHouseholdBy: integer("shared_to_household_by").references(() => users.id),
  bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
  // URL the recipe was imported from (F5). Shown as an attribution link on
  // the recipe view and public share page. Null for recipes typed from scratch.
  sourceUrl: text("source_url"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Private Recipe Flags ──────────────────────────────────
export const recipeFlags = sqliteTable("recipe_flags", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  flag: text("flag").notNull(),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Recipe dish types ─────────────────────────────────────
// Owner's override of the automatic dish type (meat, veg, egg…). Separate
// table rather than a recipes column so existing full-row recipe queries
// never depend on it. dish_types is a JSON array; "[]" means "none".
export const recipeDishTypes = sqliteTable("recipe_dish_types", {
  recipeId: integer("recipe_id")
    .primaryKey()
    .references(() => recipes.id, { onDelete: "cascade" }),
  dishTypes: text("dish_types").notNull(),
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Recipe plates ─────────────────────────────────────────
// How a dish looks in the collection: the plate design, and how its cover
// photo is framed on it. Framing belongs to photo_url; when the cover
// changes, the framing is ignored and the photo is centred again.
export const recipePlates = sqliteTable("recipe_plates", {
  recipeId: integer("recipe_id")
    .primaryKey()
    .references(() => recipes.id, { onDelete: "cascade" }),
  plate: text("plate").notNull(),
  photoUrl: text("photo_url"),
  offsetX: real("offset_x").notNull().default(0),
  offsetY: real("offset_y").notNull().default(0),
  zoom: real("zoom").notNull().default(1),
  // Crop shape on a top-down plate (lib/plates DISH_SHAPES); null = circle.
  shape: text("shape"),
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Voice Recordings ──────────────────────────────────────
export const voiceRecordings = sqliteTable("voice_recordings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  blobUrl: text("blob_url").notNull(),
  duration: integer("duration").notNull(), // seconds
  label: text("label"),
  sortOrder: integer("sort_order").default(0),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Recipe Photos ─────────────────────────────────────────
export const recipePhotos = sqliteTable("recipe_photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  blobUrl: text("blob_url").notNull(),
  // "upload" (user-added) or "generated" (AI-beautified variant of an
  // upload). Generated rows keep a pointer to their source upload.
  source: text("source").notNull().default("upload"),
  sourcePhotoId: integer("source_photo_id"),
  sortOrder: integer("sort_order").default(0),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Ingredient Catalog ─────────────────────────────────────
export const ingredientCatalog = sqliteTable("ingredient_catalog", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(), // canonical name like "chicken breast"
  category: text("category"), // "protein", "produce", "dairy", "spice", "grain", "condiment"
  defaultUnit: text("default_unit"), // "g", "ml", "pcs"
});

// ─── Ingredients ───────────────────────────────────────────
export const ingredients = sqliteTable("ingredients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  catalogIngredientId: integer("catalog_ingredient_id")
    .references(() => ingredientCatalog.id), // nullable FK to catalog
  name: text("name").notNull(), // free text for backward compat
  quantity: real("quantity"),
  unit: text("unit"), // e.g. "tbsp", "cup", "g"
  // When approximate=true, the structured quantity/unit fields are
  // replaced by quantityText (e.g. "a handful", "agak-agak", "to taste")
  // for traditional Singapore cooking that doesn't fit gram-precise
  // measurements. Both representations persist independently so toggling
  // back and forth doesn't destroy data.
  approximate: integer("approximate", { mode: "boolean" })
    .notNull()
    .default(false),
  quantityText: text("quantity_text"),
  notes: text("notes"), // e.g. "finely chopped"
  sortOrder: integer("sort_order").default(0),
});

// ─── Meal Groups ───────────────────────────────────────────
// A meal group is the whole eating occasion. Legacy meal_plans remain one
// fresh recipe per row and can be attached lazily through meal_group_id.
export const mealGroups = sqliteTable(
  "meal_groups",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    householdId: integer("household_id").references(() => households.id, {
      onDelete: "cascade",
    }),
    date: text("date").notNull(),
    mealType: text("meal_type").notNull(),
    serveAt: text("serve_at").notNull(),
    timezone: text("timezone").notNull(),
    dinerCount: integer("diner_count").notNull(),
    durationOverrideMinutes: integer("duration_override_minutes"),
    defrostAtOverride: text("defrost_at_override"),
    status: text("status").notNull().default("planned"),
    confirmedAt: text("confirmed_at"),
    confirmedBy: integer("confirmed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    revision: integer("revision").notNull().default(1),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    index("meal_groups_user_date_idx").on(t.userId, t.date),
    index("meal_groups_household_date_idx").on(t.householdId, t.date),
  ]
);

// ─── Meal Plans ────────────────────────────────────────────
export const mealPlans = sqliteTable("meal_plans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  // Household scope (Slice 1). NULL = personal plan (solo users, and all
  // rows that predate households). When set, the row belongs to the
  // household's shared plan; userId then records who added it (for
  // attribution), not ownership.
  householdId: integer("household_id").references(() => households.id, { onDelete: "cascade" }),
  date: text("date").notNull(), // "YYYY-MM-DD"
  mealType: text("meal_type").notNull(), // "breakfast" | "lunch" | "dinner" | "snack"
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  mealGroupId: integer("meal_group_id").references(() => mealGroups.id, {
    onDelete: "set null",
  }),
  servings: real("servings").notNull().default(1), // multiplier against recipe's base yield
  // NULL means legacy household ratio scaling still applies. Once a user
  // explicitly chooses diners/portions this is an absolute portion target
  // and servings stores the already-converted recipe multiplier.
  targetPortions: real("target_portions"),
  plannedOutputFridge: real("planned_output_fridge"),
  plannedOutputFreezer: real("planned_output_freezer"),
  notes: text("notes"), // optional
  cookedAt: text("cooked_at"), // ISO string, null until cooked
  // Ghost snapshot (Slice 2): minimal display data captured when the
  // recipe's owner leaves the household (or the household is deleted), so
  // existing shared slots keep rendering even if the recipe later becomes
  // inaccessible. NULL while the owner is around — the recipe join wins.
  ghostTitle: text("ghost_title"),
  ghostYield: text("ghost_yield"),
  ghostedAt: text("ghosted_at"), // ISO string; when the owner departed
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Meal Plan Blocks ──────────────────────────────────────
// A blocked slot means "we're eating something else / headed out" —
// skipped by randomize and (since blocking clears the slot's plans)
// excluded from the shopping list.
export const mealPlanBlocks = sqliteTable("meal_plan_blocks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  date: text("date").notNull(), // "YYYY-MM-DD"
  mealType: text("meal_type").notNull(), // "breakfast" | "lunch" | "dinner" | "snack"
  note: text("note"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Households ────────────────────────────────────────────
// A household is the shared operating layer for people who cook together:
// one shared meal plan (Slice 1), shared inventory/shopping (Slice 2).
// Schema allows many households per user; the UI gates to one for now.
export const households = sqliteTable("households", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  joinCode: text("join_code").notNull().unique(),
  createdBy: integer("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  // Slice 2: 30-day deletion flow. Set when the household goes
  // dead/recoverable; NULL while live. Column ships now, no logic yet.
  deletedAt: text("deleted_at"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Household Members ─────────────────────────────────────
// Flat hierarchy: "admin" | "member". Any admin can promote members and
// remove any member or admin, including the creator.
export const householdMembers = sqliteTable(
  "household_members",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    householdId: integer("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // "admin" | "member"
    joinedAt: text("joined_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [uniqueIndex("household_members_unique_idx").on(t.householdId, t.userId)]
);

// ─── Household Activity Log ────────────────────────────────
// Mirrors bookActivityLog. In-app feed only — never push notifications.
export const householdActivityLog = sqliteTable(
  "household_activity_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    householdId: integer("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    action: text("action").notNull(), // "created_household" | "joined_household" | "left_household" | "promoted_member" | "removed_member" | "added_meal" | "removed_meal" | "blocked_slot"
    targetName: text("target_name"), // recipe title, member name, blocked scope label, etc.
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [index("household_activity_log_household_idx").on(t.householdId)]
);

// ─── Household Member Blocks ───────────────────────────────
// Per-member blocking on the shared plan: "I'm not eating" for a slot /
// day / week / month. Unlike personal meal_plan_blocks, these never clear
// the slot's plans — other members keep eating. Blocked members are
// excluded from eater counts and the slot's servings scale down
// display-side (stored recipe quantities are never rewritten).
export const householdMemberBlocks = sqliteTable(
  "household_member_blocks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    householdId: integer("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scope: text("scope").notNull(), // "slot" | "day" | "week" | "month"
    // slot/day: "YYYY-MM-DD"; week: the week's Monday; month: "YYYY-MM-01".
    date: text("date").notNull(),
    // Only meaningful for scope "slot"; "" otherwise so the unique index
    // stays total (SQLite treats NULLs as distinct in unique indexes).
    mealType: text("meal_type").notNull().default(""),
    note: text("note"),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    uniqueIndex("household_member_blocks_unique_idx").on(
      t.householdId,
      t.userId,
      t.scope,
      t.date,
      t.mealType
    ),
  ]
);

// ─── Prepared meals ────────────────────────────────────────
// Batches snapshot the food's title so later recipe edits/deletion do not
// rewrite stock. Storage lives on lots so one cook can be split fridge/freezer.
export const preparedBatches = sqliteTable(
  "prepared_batches",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    householdId: integer("household_id").references(() => households.id, {
      onDelete: "cascade",
    }),
    recipeId: integer("recipe_id").references(() => recipes.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    cookedAt: text("cooked_at"),
    notes: text("notes"),
    revision: integer("revision").notNull().default(1),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    index("prepared_batches_user_idx").on(t.userId),
    index("prepared_batches_household_idx").on(t.householdId),
  ]
);

export const preparedLots = sqliteTable(
  "prepared_lots",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    batchId: integer("batch_id")
      .notNull()
      .references(() => preparedBatches.id, { onDelete: "cascade" }),
    storage: text("storage").notNull(), // "fridge" | "freezer"
    physicalPortions: real("physical_portions").notNull(),
    useByDate: text("use_by_date"),
    revision: integer("revision").notNull().default(1),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [index("prepared_lots_batch_idx").on(t.batchId)]
);

export const preparedReservations = sqliteTable(
  "prepared_reservations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mealGroupId: integer("meal_group_id")
      .notNull()
      .references(() => mealGroups.id, { onDelete: "cascade" }),
    lotId: integer("lot_id")
      .notNull()
      .references(() => preparedLots.id, { onDelete: "restrict" }),
    // Snapshot the planning choice. Moving a lot later can be flagged without
    // silently relabelling the already-planned dish.
    sourceStorage: text("source_storage").notNull(),
    plannedPortions: real("planned_portions").notNull(),
    consumedPortions: real("consumed_portions").notNull().default(0),
    status: text("status").notNull().default("reserved"),
    reheatNotes: text("reheat_notes"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    uniqueIndex("prepared_reservations_meal_lot_idx").on(t.mealGroupId, t.lotId),
    index("prepared_reservations_lot_idx").on(t.lotId, t.status),
  ]
);

export const mealConfirmationCommands = sqliteTable(
  "meal_confirmation_commands",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mealGroupId: integer("meal_group_id")
      .notNull()
      .references(() => mealGroups.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    kind: text("kind").notNull(), // "confirm" | "undo"
    payload: text("payload").notNull(),
    reversesCommandId: integer("reverses_command_id"),
    appliedAt: text("applied_at").notNull(),
  },
  (t) => [index("meal_confirmation_commands_meal_idx").on(t.mealGroupId)]
);

// Records that raw-ingredient/cooked-output effects for one fresh dish have
// been applied. The unique meal_plan_id is the double-deduction guard shared
// by Cook With Me and next-visit confirmation.
export const mealFreshEffects = sqliteTable(
  "meal_fresh_effects",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mealGroupId: integer("meal_group_id")
      .notNull()
      .references(() => mealGroups.id, { onDelete: "cascade" }),
    mealPlanId: integer("meal_plan_id")
      .notNull()
      .references(() => mealPlans.id, { onDelete: "cascade" })
      .unique(),
    recipeAttemptId: integer("recipe_attempt_id").references(() => recipeAttempts.id, {
      onDelete: "set null",
    }),
    preparedBatchId: integer("prepared_batch_id").references(() => preparedBatches.id, {
      onDelete: "set null",
    }),
    effectSnapshot: text("effect_snapshot").notNull(),
    appliedAt: text("applied_at").notNull(),
  },
  (t) => [index("meal_fresh_effects_group_idx").on(t.mealGroupId)]
);

export const mealStationAssignments = sqliteTable(
  "meal_station_assignments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mealGroupId: integer("meal_group_id")
      .notNull()
      .references(() => mealGroups.id, { onDelete: "cascade" }),
    mealPlanId: integer("meal_plan_id").references(() => mealPlans.id, {
      onDelete: "cascade",
    }),
    reservationId: integer("reservation_id").references(() => preparedReservations.id, {
      onDelete: "cascade",
    }),
    instructionId: integer("instruction_id").references(() => instructions.id, {
      onDelete: "set null",
    }),
    stationName: text("station_name").notNull(),
    startOffsetMinutes: integer("start_offset_minutes"),
    durationMinutes: integer("duration_minutes"),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [index("meal_station_assignments_group_idx").on(t.mealGroupId)]
);

export const mealConflicts = sqliteTable(
  "meal_conflicts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mealGroupId: integer("meal_group_id")
      .notNull()
      .references(() => mealGroups.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    message: text("message").notNull(),
    details: text("details"),
    resolvedAt: text("resolved_at"),
    detectedAt: text("detected_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [index("meal_conflicts_open_idx").on(t.mealGroupId, t.resolvedAt)]
);

// ─── Managed Google Calendar integration ──────────────────
// Tokens are encrypted before storage. userId is always the connecting
// credential owner; householdId selects shared-calendar scope when present.
export const calendarConnections = sqliteTable(
  "calendar_connections",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    householdId: integer("household_id").references(() => households.id, {
      onDelete: "cascade",
    }),
    googleAccountEmail: text("google_account_email").notNull(),
    grantedScopes: text("granted_scopes").notNull(),
    calendarId: text("calendar_id").notNull(),
    calendarName: text("calendar_name").notNull(),
    calendarTimezone: text("calendar_timezone").notNull(),
    status: text("status").notNull().default("connected"),
    accessTokenCiphertext: text("access_token_ciphertext"),
    accessTokenIv: text("access_token_iv"),
    refreshTokenCiphertext: text("refresh_token_ciphertext").notNull(),
    refreshTokenIv: text("refresh_token_iv").notNull(),
    accessTokenExpiresAt: text("access_token_expires_at"),
    tokenInvalidatedAt: text("token_invalidated_at"),
    syncToken: text("sync_token"),
    watchChannelId: text("watch_channel_id"),
    watchResourceId: text("watch_resource_id"),
    watchTokenHash: text("watch_token_hash"),
    watchExpiresAt: text("watch_expires_at"),
    lastSyncedAt: text("last_synced_at"),
    lastError: text("last_error"),
    disconnectedAt: text("disconnected_at"),
    revision: integer("revision").notNull().default(1),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    uniqueIndex("calendar_connections_active_household_idx")
      .on(t.householdId)
      .where(sql`${t.householdId} is not null and ${t.disconnectedAt} is null`),
    uniqueIndex("calendar_connections_active_solo_idx")
      .on(t.userId)
      .where(sql`${t.householdId} is null and ${t.disconnectedAt} is null`),
  ]
);

export const calendarActivities = sqliteTable(
  "calendar_activities",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    connectionId: integer("connection_id")
      .notNull()
      .references(() => calendarConnections.id, { onDelete: "cascade" }),
    mealGroupId: integer("meal_group_id")
      .notNull()
      .references(() => mealGroups.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // "cooking" | "defrost"
    googleEventId: text("google_event_id"),
    googleEtag: text("google_etag"),
    startAt: text("start_at"),
    endAt: text("end_at"),
    explicitDurationMinutes: integer("explicit_duration_minutes"),
    state: text("state").notNull().default("pending"),
    desiredRevision: integer("desired_revision").notNull().default(0),
    syncedRevision: integer("synced_revision").notNull().default(0),
    sourceMealRevision: integer("source_meal_revision").notNull().default(0),
    deletedExternallyAt: text("deleted_externally_at"),
    lastError: text("last_error"),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    uniqueIndex("calendar_activities_connection_meal_kind_idx").on(
      t.connectionId,
      t.mealGroupId,
      t.kind
    ),
    index("calendar_activities_meal_idx").on(t.mealGroupId),
  ]
);

export const calendarShares = sqliteTable(
  "calendar_shares",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    connectionId: integer("connection_id")
      .notNull()
      .references(() => calendarConnections.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    googleAclRuleId: text("google_acl_rule_id"),
    status: text("status").notNull().default("pending"),
    lastError: text("last_error"),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    uniqueIndex("calendar_shares_connection_user_idx").on(t.connectionId, t.userId),
    index("calendar_shares_connection_status_idx").on(t.connectionId, t.status),
  ]
);

export const calendarSyncJobs = sqliteTable(
  "calendar_sync_jobs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    connectionId: integer("connection_id")
      .notNull()
      .references(() => calendarConnections.id, { onDelete: "cascade" }),
    mealGroupId: integer("meal_group_id").references(() => mealGroups.id, {
      onDelete: "cascade",
    }),
    shareId: integer("share_id").references(() => calendarShares.id, {
      onDelete: "cascade",
    }),
    kind: text("kind"), // "cooking" | "defrost" | null
    action: text("action").notNull(),
    dedupeKey: text("dedupe_key").notNull().unique(),
    status: text("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    notBefore: text("not_before").notNull(),
    leasedAt: text("leased_at"),
    leaseToken: text("lease_token"),
    lastError: text("last_error"),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
    updatedAt: text("updated_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [
    index("calendar_sync_jobs_due_idx").on(t.status, t.notBefore),
    index("calendar_sync_jobs_share_idx").on(t.shareId),
  ]
);

// ─── Baby foods ────────────────────────────────────────────
export const babyProfiles = sqliteTable("baby_profiles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  householdId: integer("household_id").references(() => households.id, { onDelete: "cascade" }),
  birthMonth: text("birth_month").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (t) => [uniqueIndex("baby_profiles_user_id_idx").on(t.userId)]);

export const babyFoods = sqliteTable("baby_foods", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  babyProfileId: integer("baby_profile_id").notNull().references(() => babyProfiles.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  foodGroup: text("food_group").$type<"iron" | "vegetable" | "carb" | "fruit" | "fat" | "other">().notNull(),
  serveNote: text("serve_note").notNull().default(""),
  status: text("status").$type<"offer" | "hold_back" | "leave_out" | "never">().notNull().default("offer"),
  note: text("note").notNull().default(""),
  allergen: integer("allergen", { mode: "boolean" }).notNull().default(false),
  firstTriedAt: text("first_tried_at"),
  source: text("source").$type<"starter" | "custom">().notNull().default("custom"),
  starterKey: text("starter_key"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (t) => [index("baby_foods_baby_profile_id_idx").on(t.babyProfileId)]);

// ─── Inventory ─────────────────────────────────────────────
export const inventory = sqliteTable("inventory", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  // Household scope (Slice 2). NULL = personal item (solo users, and all
  // rows that predate households). When set, the row belongs to the
  // household's shared inventory; userId then records who added it (for
  // attribution), not ownership. Any member can edit/decrement it.
  householdId: integer("household_id").references(() => households.id, { onDelete: "cascade" }),
  catalogIngredientId: integer("catalog_ingredient_id")
    .references(() => ingredientCatalog.id), // nullable FK to catalog
  name: text("name").notNull(), // display name (denormalized for items without catalog entry)
  quantity: real("quantity").notNull(),
  unit: text("unit").notNull(),
  location: text("location"), // "pantry" | "fridge" | "freezer"
  expiryDate: text("expiry_date"), // "YYYY-MM-DD", nullable
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Shopping List Items ───────────────────────────────────
// Slice 2. There is no legacy shopping-list table: the solo list is
// generated on read from the meal plan and ticks live in component
// state. This table persists the SHARED household list's state — tick
// (bought) and the 2-step move-to-inventory markers — plus manual adds.
// householdId NULL + userId set is the reserved seam for per-user
// persistence later; v1 only writes household rows. Solo behaviour is
// unchanged (no rows are ever read or written for solo users).
export const shoppingListItems = sqliteTable(
  "shopping_list_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    householdId: integer("household_id").references(() => households.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    // Stable aggregation key shared with the generator:
    // "catalog_<id>_<unit>" | "manual_<name>_<unit>" | "approx_<name>_<label>".
    itemKey: text("item_key").notNull(),
    name: text("name").notNull(),
    category: text("category"),
    unit: text("unit").notNull().default(""),
    quantity: real("quantity"), // snapshot of the to-buy quantity at tick time
    approximate: integer("approximate", { mode: "boolean" }).notNull().default(false),
    source: text("source").notNull().default("generated"), // "generated" | "manual"
    catalogIngredientId: integer("catalog_ingredient_id")
      .references(() => ingredientCatalog.id),
    tickedBy: integer("ticked_by").references(() => users.id),
    tickedAt: text("ticked_at"),
    // 2-step tick → inventory idempotency: once movedAt is set the row is
    // excluded from future moves (pushing twice never double-adds).
    movedBy: integer("moved_by").references(() => users.id),
    movedAt: text("moved_at"),
    createdAt: text("created_at")
      .notNull()
      .$defaultFn(() => new Date().toISOString()),
  },
  (t) => [uniqueIndex("shopping_list_items_unique_idx").on(t.householdId, t.itemKey)]
);

// ─── Instructions ──────────────────────────────────────────
export const instructions = sqliteTable("instructions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  stepNumber: integer("step_number").notNull(),
  content: text("content").notNull(),
  tip: text("tip"), // optional "words of wisdom" or cooking tip
  imageUrl: text("image_url"),
});

// ─── Recipe Versions ───────────────────────────────────────
export const recipeVersions = sqliteTable("recipe_versions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  versionNumber: integer("version_number").notNull(),
  versionLabel: text("version_label"), // human label e.g. "1", "1.1", "1.1.2"
  sourceVersionId: integer("source_version_id"), // which version this was forked from
  captureMethod: text("capture_method").default("manual"), // "manual" | "ai_capture" | "cook_along" | "refinement"
  ingredients: text("ingredients"), // JSON stringified array
  instructions: text("instructions"), // JSON stringified array
  notes: text("notes"),
  changedBy: integer("changed_by").references(() => users.id),
  changeNote: text("change_note"),
  closenessRating: integer("closeness_rating"), // 1-5
  closenessNotes: text("closeness_notes"),
  cookingSessionDate: integer("cooking_session_date"), // unix timestamp
  photos: text("photos"), // JSON stringified array of URLs
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Recipe Attempts ───────────────────────────────────────
export const recipeAttempts = sqliteTable("recipe_attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  versionId: integer("version_id").references(() => recipeVersions.id, {
    onDelete: "set null",
  }),
  mealPlanId: integer("meal_plan_id").references(() => mealPlans.id, {
    onDelete: "set null",
  }),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  cookedAt: text("cooked_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  rating: real("rating"), // legacy: session difficulty score (removed 2026-08-03), kept for existing rows
  dishRating: real("dish_rating"), // 0.5-5, food rating captured after eating
  notes: text("notes"),
  changeNotes: text("change_notes"), // JSON stringified cook-session changes
  whatWorked: text("what_worked"),
  nextTime: text("next_time"),
  ingredientsSnapshot: text("ingredients_snapshot"),
  instructionsSnapshot: text("instructions_snapshot"),
  promotedVersionId: integer("promoted_version_id").references(
    () => recipeVersions.id,
    { onDelete: "set null" }
  ),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Recipe Next Tries ─────────────────────────────────────
// Private pending improvement plan for the next cook. Attempts record what
// happened; next tries record what the user intends to test next. A next try
// can later be promoted to a recipe version, and a version can be marked
// definitive via recipes.activeVersionId.
export const recipeNextTries = sqliteTable("recipe_next_tries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  sourceAttemptId: integer("source_attempt_id").references(() => recipeAttempts.id, {
    onDelete: "set null",
  }),
  sourceVersionId: integer("source_version_id").references(() => recipeVersions.id, {
    onDelete: "set null",
  }),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("active"),
  notes: text("notes"),
  ingredients: text("ingredients"),
  instructions: text("instructions"),
  promotedVersionId: integer("promoted_version_id").references(
    () => recipeVersions.id,
    { onDelete: "set null" }
  ),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Book Tips (Cooking Principles) ───────────────────────
export const bookTips = sqliteTable("book_tips", {
  id: text("id").primaryKey(),
  bookId: text("book_id").notNull(),
  content: text("content").notNull(),
  addedBy: text("added_by").notNull(),
  createdAt: integer("created_at").notNull(),
});

// ─── Books ─────────────────────────────────────────────────
export const books = sqliteTable("books", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description"),
  coverEmoji: text("cover_emoji").default("📚"),
  coverColor: text("cover_color").default("amber"), // amber/rose/emerald/sky/violet/slate
  createdBy: integer("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  isPublic: integer("is_public", { mode: "boolean" }).default(false),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Book Members ──────────────────────────────────────────
export const bookMembers = sqliteTable("book_members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // "owner" | "editor" | "viewer"
  joinedAt: text("joined_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Book Recipes ──────────────────────────────────────────
export const bookRecipes = sqliteTable("book_recipes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" }),
  recipeId: integer("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  addedBy: integer("added_by")
    .notNull()
    .references(() => users.id),
  sortOrder: integer("sort_order").default(0),
  addedAt: text("added_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Book Activity Log ─────────────────────────────────────
export const bookActivityLog = sqliteTable("book_activity_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  action: text("action").notNull(), // "created_book" | "added_recipe" | "removed_recipe" | "invited_member" | "removed_member" | "updated_book" | "joined_book"
  targetName: text("target_name"), // recipe title, member name, etc.
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Share Links ───────────────────────────────────────────
export const shareLinks = sqliteTable("share_links", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  token: text("token").notNull().unique(),
  resourceType: text("resource_type").notNull(), // "recipe" | "book"
  resourceId: integer("resource_id").notNull(),
  permission: text("permission").notNull(), // "view" | "edit"
  createdBy: integer("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

// ─── Relations ─────────────────────────────────────────────
export const usersRelations = relations(users, ({ one, many }) => ({
  recipes: many(recipes),
  mealPlans: many(mealPlans),
  inventoryItems: many(inventory),
  createdBooks: many(books),
  bookMemberships: many(bookMembers),
  usageEvents: many(usageEvents),
  notificationPreference: one(notificationPreferences, {
    fields: [users.id],
    references: [notificationPreferences.userId],
  }),
  pushSubscriptions: many(pushSubscriptions),
  notificationJobs: many(notificationJobs),
  pilotFeedback: many(pilotFeedback),
}));

export const recipesRelations = relations(recipes, ({ one, many }) => ({
  user: one(users, {
    fields: [recipes.userId],
    references: [users.id],
  }),
  book: one(books, {
    fields: [recipes.bookId],
    references: [books.id],
  }),
  activeVersion: one(recipeVersions, {
    fields: [recipes.activeVersionId],
    references: [recipeVersions.id],
    relationName: "activeVersion",
  }),
  ingredients: many(ingredients),
  instructions: many(instructions),
  mealPlans: many(mealPlans),
  voiceRecordings: many(voiceRecordings),
  photos: many(recipePhotos),
  bookRecipes: many(bookRecipes),
  versions: many(recipeVersions, { relationName: "recipeVersions" }),
  attempts: many(recipeAttempts),
  nextTries: many(recipeNextTries),
}));

export const recipeVersionsRelations = relations(recipeVersions, ({ one }) => ({
  recipe: one(recipes, {
    fields: [recipeVersions.recipeId],
    references: [recipes.id],
    relationName: "recipeVersions",
  }),
  changedByUser: one(users, {
    fields: [recipeVersions.changedBy],
    references: [users.id],
  }),
  sourceVersion: one(recipeVersions, {
    fields: [recipeVersions.sourceVersionId],
    references: [recipeVersions.id],
  }),
}));

export const recipeAttemptsRelations = relations(recipeAttempts, ({ one }) => ({
  recipe: one(recipes, {
    fields: [recipeAttempts.recipeId],
    references: [recipes.id],
  }),
  version: one(recipeVersions, {
    fields: [recipeAttempts.versionId],
    references: [recipeVersions.id],
  }),
  promotedVersion: one(recipeVersions, {
    fields: [recipeAttempts.promotedVersionId],
    references: [recipeVersions.id],
  }),
  mealPlan: one(mealPlans, {
    fields: [recipeAttempts.mealPlanId],
    references: [mealPlans.id],
  }),
  user: one(users, {
    fields: [recipeAttempts.userId],
    references: [users.id],
  }),
}));

export const recipeNextTriesRelations = relations(recipeNextTries, ({ one }) => ({
  recipe: one(recipes, {
    fields: [recipeNextTries.recipeId],
    references: [recipes.id],
  }),
  sourceAttempt: one(recipeAttempts, {
    fields: [recipeNextTries.sourceAttemptId],
    references: [recipeAttempts.id],
  }),
  sourceVersion: one(recipeVersions, {
    fields: [recipeNextTries.sourceVersionId],
    references: [recipeVersions.id],
  }),
  promotedVersion: one(recipeVersions, {
    fields: [recipeNextTries.promotedVersionId],
    references: [recipeVersions.id],
  }),
  user: one(users, {
    fields: [recipeNextTries.userId],
    references: [users.id],
  }),
}));

export const voiceRecordingsRelations = relations(voiceRecordings, ({ one }) => ({
  recipe: one(recipes, {
    fields: [voiceRecordings.recipeId],
    references: [recipes.id],
  }),
}));

export const recipePhotosRelations = relations(recipePhotos, ({ one }) => ({
  recipe: one(recipes, {
    fields: [recipePhotos.recipeId],
    references: [recipes.id],
  }),
}));

export const ingredientCatalogRelations = relations(ingredientCatalog, ({ many }) => ({
  ingredients: many(ingredients),
  inventoryItems: many(inventory),
}));

export const ingredientsRelations = relations(ingredients, ({ one }) => ({
  recipe: one(recipes, {
    fields: [ingredients.recipeId],
    references: [recipes.id],
  }),
  catalogIngredient: one(ingredientCatalog, {
    fields: [ingredients.catalogIngredientId],
    references: [ingredientCatalog.id],
  }),
}));

export const mealPlansRelations = relations(mealPlans, ({ one }) => ({
  user: one(users, {
    fields: [mealPlans.userId],
    references: [users.id],
  }),
  household: one(households, {
    fields: [mealPlans.householdId],
    references: [households.id],
  }),
  recipe: one(recipes, {
    fields: [mealPlans.recipeId],
    references: [recipes.id],
  }),
  mealGroup: one(mealGroups, {
    fields: [mealPlans.mealGroupId],
    references: [mealGroups.id],
  }),
}));

export const mealGroupsRelations = relations(mealGroups, ({ one, many }) => ({
  user: one(users, {
    fields: [mealGroups.userId],
    references: [users.id],
  }),
  household: one(households, {
    fields: [mealGroups.householdId],
    references: [households.id],
  }),
  plans: many(mealPlans),
  reservations: many(preparedReservations),
  conflicts: many(mealConflicts),
  stations: many(mealStationAssignments),
  calendarActivities: many(calendarActivities),
}));

export const preparedBatchesRelations = relations(preparedBatches, ({ one, many }) => ({
  user: one(users, {
    fields: [preparedBatches.userId],
    references: [users.id],
  }),
  household: one(households, {
    fields: [preparedBatches.householdId],
    references: [households.id],
  }),
  recipe: one(recipes, {
    fields: [preparedBatches.recipeId],
    references: [recipes.id],
  }),
  lots: many(preparedLots),
}));

export const preparedLotsRelations = relations(preparedLots, ({ one, many }) => ({
  batch: one(preparedBatches, {
    fields: [preparedLots.batchId],
    references: [preparedBatches.id],
  }),
  reservations: many(preparedReservations),
}));

export const preparedReservationsRelations = relations(preparedReservations, ({ one }) => ({
  mealGroup: one(mealGroups, {
    fields: [preparedReservations.mealGroupId],
    references: [mealGroups.id],
  }),
  lot: one(preparedLots, {
    fields: [preparedReservations.lotId],
    references: [preparedLots.id],
  }),
}));

export const calendarConnectionsRelations = relations(calendarConnections, ({ one, many }) => ({
  user: one(users, {
    fields: [calendarConnections.userId],
    references: [users.id],
  }),
  household: one(households, {
    fields: [calendarConnections.householdId],
    references: [households.id],
  }),
  activities: many(calendarActivities),
  shares: many(calendarShares),
  jobs: many(calendarSyncJobs),
}));

export const calendarActivitiesRelations = relations(calendarActivities, ({ one }) => ({
  connection: one(calendarConnections, {
    fields: [calendarActivities.connectionId],
    references: [calendarConnections.id],
  }),
  mealGroup: one(mealGroups, {
    fields: [calendarActivities.mealGroupId],
    references: [mealGroups.id],
  }),
}));

export const householdsRelations = relations(households, ({ one, many }) => ({
  creator: one(users, {
    fields: [households.createdBy],
    references: [users.id],
  }),
  members: many(householdMembers),
  activityLog: many(householdActivityLog),
  memberBlocks: many(householdMemberBlocks),
  mealPlans: many(mealPlans),
}));

export const householdMembersRelations = relations(householdMembers, ({ one }) => ({
  household: one(households, {
    fields: [householdMembers.householdId],
    references: [households.id],
  }),
  user: one(users, {
    fields: [householdMembers.userId],
    references: [users.id],
  }),
}));

export const householdActivityLogRelations = relations(householdActivityLog, ({ one }) => ({
  household: one(households, {
    fields: [householdActivityLog.householdId],
    references: [households.id],
  }),
  user: one(users, {
    fields: [householdActivityLog.userId],
    references: [users.id],
  }),
}));

export const householdMemberBlocksRelations = relations(householdMemberBlocks, ({ one }) => ({
  household: one(households, {
    fields: [householdMemberBlocks.householdId],
    references: [households.id],
  }),
  user: one(users, {
    fields: [householdMemberBlocks.userId],
    references: [users.id],
  }),
}));

export const inventoryRelations = relations(inventory, ({ one }) => ({
  user: one(users, {
    fields: [inventory.userId],
    references: [users.id],
  }),
  catalogIngredient: one(ingredientCatalog, {
    fields: [inventory.catalogIngredientId],
    references: [ingredientCatalog.id],
  }),
}));

export const instructionsRelations = relations(instructions, ({ one }) => ({
  recipe: one(recipes, {
    fields: [instructions.recipeId],
    references: [recipes.id],
  }),
}));

export const booksRelations = relations(books, ({ one, many }) => ({
  creator: one(users, {
    fields: [books.createdBy],
    references: [users.id],
  }),
  members: many(bookMembers),
  recipes: many(bookRecipes),
  activityLog: many(bookActivityLog),
  tips: many(bookTips),
}));

export const bookMembersRelations = relations(bookMembers, ({ one }) => ({
  book: one(books, {
    fields: [bookMembers.bookId],
    references: [books.id],
  }),
  user: one(users, {
    fields: [bookMembers.userId],
    references: [users.id],
  }),
}));

export const bookRecipesRelations = relations(bookRecipes, ({ one }) => ({
  book: one(books, {
    fields: [bookRecipes.bookId],
    references: [books.id],
  }),
  recipe: one(recipes, {
    fields: [bookRecipes.recipeId],
    references: [recipes.id],
  }),
  addedByUser: one(users, {
    fields: [bookRecipes.addedBy],
    references: [users.id],
  }),
}));

export const bookActivityLogRelations = relations(bookActivityLog, ({ one }) => ({
  book: one(books, {
    fields: [bookActivityLog.bookId],
    references: [books.id],
  }),
  user: one(users, {
    fields: [bookActivityLog.userId],
    references: [users.id],
  }),
}));

export const usageEventsRelations = relations(usageEvents, ({ one }) => ({
  user: one(users, {
    fields: [usageEvents.userId],
    references: [users.id],
  }),
  recipe: one(recipes, {
    fields: [usageEvents.recipeId],
    references: [recipes.id],
  }),
  book: one(books, {
    fields: [usageEvents.bookId],
    references: [books.id],
  }),
  mealPlan: one(mealPlans, {
    fields: [usageEvents.mealPlanId],
    references: [mealPlans.id],
  }),
}));

export const notificationPreferencesRelations = relations(notificationPreferences, ({ one }) => ({
  user: one(users, {
    fields: [notificationPreferences.userId],
    references: [users.id],
  }),
}));

export const pushSubscriptionsRelations = relations(pushSubscriptions, ({ one }) => ({
  user: one(users, {
    fields: [pushSubscriptions.userId],
    references: [users.id],
  }),
}));

export const notificationJobsRelations = relations(notificationJobs, ({ one }) => ({
  user: one(users, {
    fields: [notificationJobs.userId],
    references: [users.id],
  }),
}));


export const pilotFeedbackRelations = relations(pilotFeedback, ({ one }) => ({
  user: one(users, {
    fields: [pilotFeedback.userId],
    references: [users.id],
  }),
}));

// ─── Types ─────────────────────────────────────────────────
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Recipe = typeof recipes.$inferSelect;
export type NewRecipe = typeof recipes.$inferInsert;
export type RecipeFlagRow = typeof recipeFlags.$inferSelect;
export type NewRecipeFlagRow = typeof recipeFlags.$inferInsert;
export type IngredientCatalog = typeof ingredientCatalog.$inferSelect;
export type NewIngredientCatalog = typeof ingredientCatalog.$inferInsert;
export type Ingredient = typeof ingredients.$inferSelect;
export type NewIngredient = typeof ingredients.$inferInsert;
export type MealPlan = typeof mealPlans.$inferSelect;
export type NewMealPlan = typeof mealPlans.$inferInsert;
export type MealGroup = typeof mealGroups.$inferSelect;
export type NewMealGroup = typeof mealGroups.$inferInsert;
export type PreparedBatch = typeof preparedBatches.$inferSelect;
export type NewPreparedBatch = typeof preparedBatches.$inferInsert;
export type PreparedLot = typeof preparedLots.$inferSelect;
export type NewPreparedLot = typeof preparedLots.$inferInsert;
export type PreparedReservation = typeof preparedReservations.$inferSelect;
export type NewPreparedReservation = typeof preparedReservations.$inferInsert;
export type MealConflict = typeof mealConflicts.$inferSelect;
export type NewMealConflict = typeof mealConflicts.$inferInsert;
export type MealStationAssignment = typeof mealStationAssignments.$inferSelect;
export type NewMealStationAssignment = typeof mealStationAssignments.$inferInsert;
export type CalendarConnection = typeof calendarConnections.$inferSelect;
export type NewCalendarConnection = typeof calendarConnections.$inferInsert;
export type CalendarActivity = typeof calendarActivities.$inferSelect;
export type NewCalendarActivity = typeof calendarActivities.$inferInsert;
export type CalendarShare = typeof calendarShares.$inferSelect;
export type NewCalendarShare = typeof calendarShares.$inferInsert;
export type CalendarSyncJob = typeof calendarSyncJobs.$inferSelect;
export type NewCalendarSyncJob = typeof calendarSyncJobs.$inferInsert;
export type Inventory = typeof inventory.$inferSelect;
export type BabyProfile = typeof babyProfiles.$inferSelect;
export type BabyFood = typeof babyFoods.$inferSelect;
export type NewInventory = typeof inventory.$inferInsert;
export type Instruction = typeof instructions.$inferSelect;
export type NewInstruction = typeof instructions.$inferInsert;
export type VoiceRecording = typeof voiceRecordings.$inferSelect;
export type NewVoiceRecording = typeof voiceRecordings.$inferInsert;
export type RecipePhoto = typeof recipePhotos.$inferSelect;
export type NewRecipePhoto = typeof recipePhotos.$inferInsert;
export type Book = typeof books.$inferSelect;
export type NewBook = typeof books.$inferInsert;
export type BookMember = typeof bookMembers.$inferSelect;
export type NewBookMember = typeof bookMembers.$inferInsert;
export type BookRecipe = typeof bookRecipes.$inferSelect;
export type NewBookRecipe = typeof bookRecipes.$inferInsert;
export type BookActivityLog = typeof bookActivityLog.$inferSelect;
export type NewBookActivityLog = typeof bookActivityLog.$inferInsert;
export type RecipeVersion = typeof recipeVersions.$inferSelect;
export type NewRecipeVersion = typeof recipeVersions.$inferInsert;
export type RecipeAttempt = typeof recipeAttempts.$inferSelect;
export type NewRecipeAttempt = typeof recipeAttempts.$inferInsert;
export type RecipeNextTry = typeof recipeNextTries.$inferSelect;
export type NewRecipeNextTry = typeof recipeNextTries.$inferInsert;
export type BookTip = typeof bookTips.$inferSelect;
export type NewBookTip = typeof bookTips.$inferInsert;
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type NewPasswordResetToken = typeof passwordResetTokens.$inferInsert;
export type AuthRateLimit = typeof authRateLimits.$inferSelect;
export type NewAuthRateLimit = typeof authRateLimits.$inferInsert;
export type UsageEvent = typeof usageEvents.$inferSelect;
export type NewUsageEvent = typeof usageEvents.$inferInsert;
export type NotificationPreference = typeof notificationPreferences.$inferSelect;
export type NewNotificationPreference = typeof notificationPreferences.$inferInsert;
export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type NewPushSubscription = typeof pushSubscriptions.$inferInsert;
export type NotificationJob = typeof notificationJobs.$inferSelect;
export type NewNotificationJob = typeof notificationJobs.$inferInsert;
export type PilotFeedback = typeof pilotFeedback.$inferSelect;
export type NewPilotFeedback = typeof pilotFeedback.$inferInsert;
export type Household = typeof households.$inferSelect;
export type NewHousehold = typeof households.$inferInsert;
export type HouseholdMember = typeof householdMembers.$inferSelect;
export type NewHouseholdMember = typeof householdMembers.$inferInsert;
export type HouseholdActivityLog = typeof householdActivityLog.$inferSelect;
export type NewHouseholdActivityLog = typeof householdActivityLog.$inferInsert;
export type HouseholdMemberBlock = typeof householdMemberBlocks.$inferSelect;
export type NewHouseholdMemberBlock = typeof householdMemberBlocks.$inferInsert;
