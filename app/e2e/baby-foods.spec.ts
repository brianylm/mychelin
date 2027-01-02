import path from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { cleanupUsers, signup, uniqueEmail, createRecipe } from "./helpers";

const PREFIX = "e2e-baby-foods";
const shots = path.resolve(__dirname, "../../.verify/shots");
const month = () => new Date().toISOString().slice(0, 7);
const monthOffset = (months: number) => {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() - months);
  return date.toISOString().slice(0, 7);
};

async function openProfile(page: Page) {
  await page.getByRole("button", { name: /^Open profile for / }).first().click();
  await expect(page.getByRole("heading", { name: "Profile & Settings" })).toBeVisible();
}

test.afterAll(async () => { await cleanupUsers(PREFIX); });

test("baby fit appears in recipe reading and at the fork step", async ({ page }) => {
  await signup(page, uniqueEmail(PREFIX), "TestFoods123!", "Test Cook");
  expect((await page.request.post("/api/baby", { data: { birthMonth: month() } })).status()).toBe(201);
  const recipe = await createRecipe(page, {
    title: "E2E Test Portion Recipe",
    ingredients: [{ name: "Test meat A" }, { name: "Salt" }],
    instructions: [{ content: "Boil test meat A in water" }, { content: "Add salt" }],
  });
  await page.goto(`/app?recipe=${recipe.id}`);
  await expect(page.getByTestId("baby-fit-note")).toContainText("leave out Salt until the baby's portion is out");
  await expect(page.getByTestId("baby-fit-note")).toContainText("Leave out of baby's portion: Salt");
  await page.getByTestId("baby-fit-note").screenshot({ path: path.join(shots, "baby-fit-note.png") });
  // The recipe's own button (it carries the chef-hat icon). A new account may
  // also show the first-cook mission card's "Cook with me", depending on how
  // fast its data loads.
  await page.getByRole("button", { name: "Cook with me", exact: true }).filter({ has: page.locator("svg") }).click();
  await expect(page.getByText("Boil test meat A in water").last()).toBeVisible();
  await expect(page.getByTestId("baby-fork-banner")).toHaveCount(0);
  await page.getByRole("button", { name: "Next step", exact: true }).click();
  await expect(page.getByTestId("baby-fork-banner")).toContainText("Take baby's portion out now");
  await page.screenshot({ path: path.join(shots, "baby-fork-banner.png") });
});

test("recipe reading can show and hide its rule-based baby version", async ({ page }) => {
  await signup(page, uniqueEmail(PREFIX), "TestFoods123!", "Test Cook");
  expect((await page.request.post("/api/baby", { data: { birthMonth: month() } })).status()).toBe(201);
  const recipe = await createRecipe(page, {
    title: "E2E Baby Version Chicken",
    ingredients: [{ name: "Chicken thigh" }, { name: "Light soy sauce" }],
    instructions: [{ content: "Season chicken thigh with light soy sauce." }, { content: "Fry the chicken thigh for 8 minutes." }],
  });
  await page.goto(`/app?recipe=${recipe.id}`);
  await page.getByRole("button", { name: "Show baby version", exact: true }).click();
  const panel = page.getByTestId("baby-version");
  await expect(panel).toContainText("set aside the baby's share of chicken");
  await panel.screenshot({ path: path.join(shots, "baby-version.png") });
  await page.getByRole("button", { name: "Hide baby version", exact: true }).click();
  await expect(panel).toHaveCount(0);
});

test("fresh account opts in, manages foods, restores, disables and deletes data", async ({ page }) => {
  test.setTimeout(120_000);
  await signup(page, uniqueEmail(PREFIX), "TestFoods123!", "Test Cook");
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Start your recipe library" })).toBeVisible();
  await expect(page.getByText(/baby/i)).toHaveCount(0);
  for (const tab of ["Inventory", "Shopping", "Plan"]) {
    await page.getByRole("button", { name: new RegExp(`^(Meal )?${tab}$`) }).first().click();
    await expect(page.getByText(/baby/i)).toHaveCount(0);
  }
  await openProfile(page);
  await expect(page.getByRole("heading", { name: "Cooking for a baby" })).toBeVisible();
  await expect(page.getByText("Plan baby-friendly portions from the meals you already cook.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open baby foods" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Baby foods", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Turn on baby foods", exact: true }).click();
  const optIn = page.getByRole("dialog", { name: "Cooking for a baby" });
  await optIn.getByLabel("Baby's birth month").fill("2000-01");
  await optIn.getByRole("button", { name: "Turn on baby foods" }).click();
  await expect(optIn.getByRole("alert")).toContainText("past 36 months");
  await optIn.getByLabel("Baby's birth month").fill(monthOffset(6));
  await optIn.getByRole("button", { name: "Turn on baby foods" }).click();
  await expect(page.getByRole("heading", { name: "Baby foods", exact: true })).toBeVisible();
  // Meal ideas live on the Plan tab only (2027-01-02).
  await expect(page.getByText("Baby meal ideas this week", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /^(Meal )?Plan$/ }).first().click();
  await expect(page.getByTestId("baby-meal-ideas")).toBeVisible();
  await expect(page.getByTestId("baby-idea")).toHaveCount(3);
  await page.getByTestId("baby-idea").first().click();
  const ideaDialog = page.getByRole("dialog");
  const plannedTitle = await ideaDialog.locator("h2").textContent();
  await expect(ideaDialog.getByText("How to serve at", { exact: false })).toBeVisible();
  await expect(ideaDialog.getByRole("heading", { name: "For the adults" })).toBeVisible();
  await ideaDialog.getByRole("button", { name: "Add to plan" }).click();
  await expect(ideaDialog.getByRole("status")).toContainText("Added to");
  await ideaDialog.getByRole("button", { name: "Save to my recipes" }).click();
  await expect(ideaDialog.getByRole("status")).toContainText("Saved.");
  await expect(ideaDialog.getByText("Saved to your recipes", { exact: true })).toBeVisible();
  // The iron-rich pick for an untried starter list always has at least one untried food.
  const markTried = ideaDialog.getByRole("button", { name: "Mark tried today" });
  const untried = await markTried.count();
  expect(untried).toBeGreaterThan(0);
  await markTried.first().click();
  await expect(markTried).toHaveCount(untried - 1);
  await page.keyboard.press("Escape");
  await expect(ideaDialog).toHaveCount(0);
  expect(plannedTitle).toBeTruthy();
  // The planned idea appears in the calendar as a cookable meal.
  await expect(page.getByRole("button", { name: `Cook ${plannedTitle}`, exact: true }).first()).toBeVisible();
  await openProfile(page);
  await page.getByRole("button", { name: "Open baby foods" }).click();
  await expect(page.getByRole("heading", { name: "Baby foods", exact: true })).toBeVisible();
  await expect(page.getByText("General guidance, not medical advice. Follow your doctor's advice for your child.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Pork mince", exact: true })).toBeVisible();
  await expect(page.getByText("Introduce one at a time", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Add anything your child must never have.")).toBeVisible();
  expect((await (await page.request.get("/api/baby")).json()).foods).toHaveLength(46);

  await page.getByRole("button", { name: "Add item", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "Add item", exact: true });
  await dialog.getByLabel("Name", { exact: true }).fill("test food A");
  await dialog.getByLabel("Group", { exact: true }).selectOption("other");
  await dialog.getByLabel("Status", { exact: true }).selectOption("never");
  await dialog.getByLabel("How to serve").fill("test serve note A");
  // An API error must preserve the draft so the user can retry.
  await page.route("**/api/baby/foods", async (route) => {
    if (route.request().method() === "POST") await route.fulfill({ status: 409, json: { error: "Test save failed. Try again." } });
    else await route.continue();
  });
  await dialog.getByRole("button", { name: "Add item", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Test save failed. Try again.");
  await expect(dialog.getByLabel("Name", { exact: true })).toHaveValue("test food A");
  await page.unroute("**/api/baby/foods");
  await dialog.getByRole("button", { name: "Add item", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const never = page.getByRole("region", { name: "Never", exact: true });
  await expect(never.getByText("test food A", { exact: true })).toBeVisible();
  await never.getByRole("button", { name: "Edit test food A", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Edit item", exact: true });
  await expect(dialog.getByLabel("Group", { exact: true })).toHaveValue("other");
  await dialog.getByLabel("Note", { exact: true }).fill("test note A");
  await dialog.getByLabel("Allergen", { exact: true }).check();
  const date = new Date().toISOString().slice(0, 10);
  await dialog.getByLabel("First tried date").fill(date);
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await openProfile(page);
  await expect(page.getByText("47 items in your baby foods list.")).toBeVisible();
  await page.getByRole("button", { name: "Open baby foods" }).click();
  await expect(never.getByText("test note A", { exact: true })).toBeVisible();
  await expect(never.getByText(`First tried ${date}`)).toBeVisible();
  await never.getByRole("button", { name: "Remove test food A", exact: true }).click();
  let confirmation = page.getByRole("dialog", { name: "Remove test food A?", exact: true });
  await confirmation.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(never.getByText("test food A", { exact: true })).toBeVisible();
  await never.getByRole("button", { name: "Remove test food A", exact: true }).click();
  await confirmation.getByRole("button", { name: "Remove item" }).click();
  await expect(never.getByText("test food A", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Edit Pork mince", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Edit item", exact: true });
  await dialog.getByLabel("Note", { exact: true }).fill("test note B");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Remove Salt", exact: true }).click();
  await page.getByRole("dialog", { name: "Remove Salt?", exact: true }).getByRole("button", { name: "Remove item" }).click();
  await expect(page.getByRole("button", { name: "Edit Salt", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Restore starter items" }).click();
  await expect(page.getByRole("button", { name: "Edit Salt", exact: true })).toBeVisible();
  await expect(page.getByText("test note B", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Back to Profile" }).click();
  await page.getByRole("button", { name: "Turn off baby foods" }).click();
  await expect(page.getByRole("button", { name: "Open baby foods" })).toHaveCount(0);
  const disabled = await (await page.request.get("/api/baby")).json();
  expect(disabled.profile.enabled).toBe(false);
  expect(disabled.foods).toHaveLength(46);
  await page.getByRole("button", { name: "Turn on baby foods", exact: true }).click();
  await expect(page.getByText("46 items in your baby foods list.")).toBeVisible();
  await page.getByRole("button", { name: "Open baby foods" }).click();
  await page.getByRole("button", { name: "Delete baby data", exact: true }).click();
  confirmation = page.getByRole("dialog", { name: "Delete baby data?", exact: true });
  await confirmation.getByRole("button", { name: "Delete baby data", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Profile & Settings" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Turn on baby foods", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open baby foods" })).toHaveCount(0);
  expect(await (await page.request.get("/api/baby")).json()).toEqual({ profile: null, foods: [] });
});

test("household member sees the shared on state and can edit the list", async ({ page, browser }) => {
  await signup(page, uniqueEmail(PREFIX), "TestFoods123!", "Test Cook A");
  const created = await page.request.post("/api/households", { data: { name: "Test household" } });
  expect(created.status()).toBe(201);
  const { household } = await created.json();
  expect((await page.request.post("/api/baby", { data: { birthMonth: month() } })).status()).toBe(201);
  const context = await browser.newContext();
  try {
    const member = await context.newPage();
    await signup(member, uniqueEmail(PREFIX), "TestFoods123!", "Test Cook B");
    expect((await member.request.post("/api/households/join", { data: { joinCode: household.joinCode } })).ok()).toBe(true);
    await member.goto("/app");
    await openProfile(member);
    await expect(member.getByText("46 items in your baby foods list.")).toBeVisible();
    await member.getByRole("button", { name: "Open baby foods" }).click();
    await member.getByRole("button", { name: "Edit Pork mince", exact: true }).click();
    const dialog = member.getByRole("dialog", { name: "Edit item", exact: true });
    await dialog.getByLabel("Note", { exact: true }).fill("test shared note");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toHaveCount(0);
    const owner = await (await page.request.get("/api/baby")).json();
    expect(owner.foods.find((food: { name: string }) => food.name === "Pork mince").note).toBe("test shared note");
  } finally {
    await context.close();
  }
});

test("list and editor fit supported widths and retain keyboard focus", async ({ page }) => {
  test.setTimeout(120_000);
  await signup(page, uniqueEmail(PREFIX), "TestFoods123!", "Test Cook");
  expect((await page.request.post("/api/baby", { data: { birthMonth: month() } })).status()).toBe(201);
  await page.goto("/app");
  await openProfile(page);
  await page.getByRole("button", { name: "Open baby foods" }).click();
  for (const width of [320, 375, 414, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.getByRole("heading", { name: "Baby foods", exact: true })).toBeVisible();
    const add = page.getByRole("button", { name: "Add item", exact: true });
    expect((await add.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await add.click();
    const dialog = page.getByRole("dialog", { name: "Add item", exact: true });
    await dialog.getByLabel("Name", { exact: true }).pressSequentially("test food A");
    await expect(dialog.getByLabel("Name", { exact: true })).toBeFocused();
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(add).toBeFocused();
  }
});
