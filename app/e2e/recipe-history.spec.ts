import { test, expect } from "@playwright/test";
import { cleanupUsers, createRecipe, signup, uniqueEmail } from "./helpers";

// Keep this change must change the recipe itself, and Restore must bring the
// old recipe back (2027-01-02 history clean-up).
const PREFIX = "e2e-history";

test.afterAll(async () => {
  await cleanupUsers(PREFIX);
});

async function porkAmount(page: import("@playwright/test").Page, recipeId: number) {
  const recipe = await (await page.request.get(`/api/recipes/${recipeId}`)).json();
  return recipe.ingredients.find((i: { name: string }) => /pork belly/i.test(i.name))?.quantity;
}

test("Keep this change updates the recipe and Restore brings it back", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Phone covers the flow; the buttons are the same on desktop.");
  test.setTimeout(120_000);
  await signup(page, uniqueEmail(PREFIX), "HistoryFlow1!", "History Cook", { onboarded: true });
  const recipe = await createRecipe(page, {
    title: "Braised pork",
    ingredients: [
      { name: "pork belly", quantity: 500, unit: "g" },
      { name: "dark soy sauce", quantity: 2, unit: "tbsp" },
    ],
    instructions: [{ content: "Blanch the pork" }, { content: "Braise for 1 hour" }],
  });
  const nextTry = await page.request.post(`/api/recipes/${recipe.id}/next-try`, {
    data: {
      notes: "More pork",
      ingredients: [
        { name: "pork belly", quantity: 600, unit: "g" },
        { name: "dark soy sauce", quantity: 2, unit: "tbsp" },
      ],
      instructions: [],
    },
  });
  expect(nextTry.ok()).toBe(true);

  await page.goto(`/app?recipe=${recipe.id}`);
  await expect(page.getByRole("heading", { name: "Try next time" })).toBeVisible();
  await expect(page.getByText(/Promote|definitive/i)).toHaveCount(0);
  await page.getByRole("heading", { name: "Try next time" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "../.verify/shots/history-try-next-time.png" });
  await page.getByRole("button", { name: "Keep this change" }).click();
  await expect(page.getByText("Recipe updated. The old one is in History.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Try next time" })).toHaveCount(0);
  await expect.poll(() => porkAmount(page, recipe.id)).toBe(600);
  // The one-time pilot feedback prompt may open after the first kept change.
  await page.getByRole("button", { name: "Close feedback" }).click({ timeout: 5_000 }).catch(() => undefined);

  // History: the kept change is current, the original is one entry back.
  await expect(page.getByRole("heading", { name: "History", exact: true })).toBeVisible();
  await expect(page.getByText("Current recipe")).toBeVisible();
  await page.getByRole("heading", { name: "Cooking log & history" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "../.verify/shots/history-list.png", fullPage: false });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /Options for .* copy$/ }).first().click();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByText("Recipe restored. The one it replaced is in History.")).toBeVisible();
  await expect.poll(() => porkAmount(page, recipe.id)).toBe(500);
});
