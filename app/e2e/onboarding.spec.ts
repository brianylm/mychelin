import { test, expect, type Page } from "@playwright/test";
import { cleanupUsers, signup, uniqueEmail } from "./helpers";

const PREFIX = "e2e-onboarding";
const PASSWORD = "E2eOnboarding123!";

test.afterAll(async () => {
  await cleanupUsers(PREFIX);
});

async function newUser(page: Page) {
  await signup(page, uniqueEmail(PREFIX), PASSWORD, "Onboarding Test", { onboarded: false });
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "What do you have to start with?" })).toBeVisible({
    timeout: 60_000,
  });
}

test.describe("one-question onboarding", () => {
  test.describe.configure({ timeout: 90_000 });

  test("a link opens link import", async ({ page }) => {
    await newUser(page);
    await page.getByRole("button", { name: /^A link/ }).click();
    await expect(page.getByRole("dialog").getByPlaceholder(/https?:/i)).toBeVisible({ timeout: 30_000 });
  });

  test("notes open paste", async ({ page }) => {
    await newUser(page);
    await page.getByRole("button", { name: /^Notes or a message/ }).click();
    await expect(page.getByRole("dialog").locator("textarea").first()).toBeVisible({ timeout: 30_000 });
  });

  test("a family dish opens conversation capture", async ({ page }) => {
    await newUser(page);
    await page.getByRole("button", { name: /^A dish my family makes/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "What do you have to start with?" })).not.toBeVisible();
  });

  test("closing an empty family-dish capture keeps the draft", async ({ page }) => {
    await newUser(page);
    await page.getByRole("button", { name: /^A dish my family makes/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 30_000 });

    // Nothing was said yet, so closing does not ask for confirmation.
    await page.keyboard.press("Escape");
    await expect(page.getByText("Saved as a draft")).toBeVisible({ timeout: 30_000 });

    await page.reload();
    const recipes = (await (await page.request.get("/api/recipes")).json()) as Array<{ title: string; status: string }>;
    expect(recipes).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: "Untitled recipe", status: "draft" })])
    );
  });

  test("the empty library re-opens the start options", async ({ page }) => {
    await newUser(page);
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(page.getByText("Start your recipe library")).toBeVisible({ timeout: 60_000 });

    await page.getByRole("button", { name: "Show start options" }).click();
    await expect(page.getByRole("heading", { name: "What do you have to start with?" })).toBeVisible({
      timeout: 30_000,
    });
    await page.getByRole("button", { name: /^A link/ }).click();
    await expect(page.getByRole("dialog").getByPlaceholder(/https?:/i)).toBeVisible({ timeout: 30_000 });
  });

  test("nothing yet adds the dish first, then starts the mission", async ({ page }) => {
    await newUser(page);
    await page.getByRole("button", { name: /^Nothing yet/ }).click();
    await page.getByRole("button", { name: /^Onion omelette/i }).click();
    await page.getByRole("button", { name: "Use this dish" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Choose the dish for your first cook-along.")).toBeVisible({ timeout: 30_000 });
    await expect(dialog.getByText(/onion omelette/i)).toBeVisible();

    // Closing the mission leaves the resumable card without a reload.
    await page.keyboard.press("Escape");
    await expect(page.getByText("Cook your first dish")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("button", { name: "Open Onion omelette" })).toBeVisible();
  });

  test("a failed dish save does not complete onboarding", async ({ page }) => {
    await newUser(page);
    await page.route("**/api/recipes", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 500, json: { error: "Could not add that dish. Try again." } })
        : route.continue()
    );
    await page.getByRole("button", { name: /^Nothing yet/ }).click();
    await page.getByRole("button", { name: "Use this dish" }).click();
    await expect(page.locator("p[role=alert]")).toHaveText("Could not add that dish. Try again.");

    const preferences = await (await page.request.get("/api/user/preferences")).json();
    expect(preferences.onboardingCompleted).toBe(false);
  });

  test("skip lands on the library and asks for a first recipe", async ({ page }) => {
    await newUser(page);
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(page.getByText("Start your recipe library")).toBeVisible({ timeout: 60_000 });
    await page.reload();
    await expect(page.getByRole("heading", { name: "What do you have to start with?" })).not.toBeVisible();
    await expect(page.getByText("Start your recipe library")).toBeVisible({ timeout: 60_000 });
  });
});
