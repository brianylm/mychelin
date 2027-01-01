import { test, expect } from "@playwright/test";
import { cleanupUsers, createRecipe, signup, uniqueEmail } from "./helpers";

// B's 2026-12-12 notes: Library info autofill, a dish-style list that closes
// on a phone, and long titles that stay inside the cooking log card.
const PREFIX = "e2e-ux-1212";
const LONG_TITLE =
  "Grandma's extremely long braised pork belly with salted vegetables and hard-boiled eggs for Sunday lunch";
test.use({ timezoneId: "Asia/Singapore" });

test.afterAll(async () => {
  await cleanupUsers(PREFIX);
});

test("Library info fills itself and the dish-style list closes", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Phone behaviour.");
  test.setTimeout(120_000);
  await signup(page, uniqueEmail(PREFIX), "UxNotes1212!", "Ux Cook", { onboarded: true });
  const recipe = await createRecipe(page, {
    title: "Stew soup",
    yield: "",
    ingredients: [
      { name: "salt", quantity: 1, unit: "tsp" },
      { name: "pork ribs", quantity: 500, unit: "g" },
      { name: "lotus root", quantity: 300, unit: "g" },
    ],
    instructions: [{ content: "Blanch ribs 5 min" }, { content: "Simmer everything 1 hour" }],
  });

  // Autofill runs when the owner reads the recipe. Local verification has no
  // AI key, so this exercises the local pass.
  const autofill = page.waitForResponse(
    (res) => res.url().includes(`/api/recipes/${recipe.id}/autofill-details`) && res.request().method() === "POST"
  );
  await page.goto(`/app?recipe=${recipe.id}`);
  const body = await (await autofill).json();
  expect(body.filled).toMatchObject({ description: "Pork ribs and lotus root.", cookTime: 65 });

  await page.getByRole("button", { name: /Library info/ }).click();
  await expect(page.getByText("Pork ribs and lotus root.").first()).toBeVisible();

  const input = page.getByRole("combobox", { name: "Cuisine / dish style" });
  await input.click();
  await expect(page.getByRole("button", { name: "Cantonese" })).toBeVisible();
  // Tap a non-interactive area: the list must close.
  await page.getByText("Quick summary", { exact: true }).tap();
  await expect(page.getByRole("button", { name: "Cantonese" })).toHaveCount(0);
  // The chevron toggles it open and closed.
  await page.getByRole("button", { name: /Open Cuisine \/ dish style list/ }).tap();
  await expect(page.getByRole("button", { name: "Cantonese" })).toBeVisible();
  await page.getByRole("button", { name: /Close Cuisine \/ dish style list/ }).tap();
  await expect(page.getByRole("button", { name: "Cantonese" })).toHaveCount(0);
});

test("a long recipe title stays inside its cooking log card", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Phone behaviour.");
  test.setTimeout(120_000);
  await signup(page, uniqueEmail(PREFIX), "UxNotes1212!", "Ux Logger", { onboarded: true });
  const recipe = await createRecipe(page, { title: LONG_TITLE });
  const res = await page.request.post(`/api/recipes/${recipe.id}/attempts`, { data: {} });
  expect(res.ok()).toBeTruthy();

  await page.goto("/app?view=activity");
  const title = page.getByRole("button", { name: LONG_TITLE, exact: true });
  await expect(title).toBeVisible({ timeout: 30_000 });
  const card = title.locator("xpath=ancestor::article[1]");
  const [titleBox, cardBox] = [await title.boundingBox(), await card.boundingBox()];
  expect(titleBox && cardBox).toBeTruthy();
  expect(titleBox!.x + titleBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
  await page.screenshot({ path: testInfo.outputPath("cooking-log.png") });
});
