import { test, expect } from "@playwright/test";
import { cleanupUsers, createRecipe, signup, uniqueEmail } from "./helpers";

// B's 2027-01-01 notes: search the plate collection, book names under dish
// names, a readable save status in the recipe header, and a switch to cook
// for adults only.
const PREFIX = "e2e-ux-0101";
const month = () => new Date().toISOString().slice(0, 7);

test.afterAll(async () => {
  await cleanupUsers(PREFIX);
});

test("collection search, book names, header save chip and the adults-only switch", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Phone behaviour.");
  test.setTimeout(120_000);
  await signup(page, uniqueEmail(PREFIX), "UxNotes0101!", "Ux Cook", { onboarded: true });
  const kaya = await createRecipe(page, { title: "Kaya" });
  await createRecipe(page, { title: "Braised pork" });
  const book = await (await page.request.post("/api/books", { data: { title: "Ah Ma's kitchen" } })).json();
  expect((await page.request.post(`/api/books/${book.id}/recipes`, { data: { recipeId: kaya.id } })).ok()).toBe(true);

  await page.goto("/app");
  const dishes = page.getByRole("list", { name: "Your dishes" });
  await expect(dishes.getByRole("button", { name: "Open Kaya" })).toBeVisible();
  await expect(dishes.getByText("Ah Ma's kitchen")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search dishes" }).fill("pork");
  await expect(dishes.getByRole("button", { name: "Open Braised pork" })).toBeVisible();
  await expect(dishes.getByRole("button", { name: "Open Kaya" })).toHaveCount(0);
  // Book names match too.
  await page.getByRole("searchbox", { name: "Search dishes" }).fill("ah ma");
  await expect(dishes.getByRole("button", { name: "Open Kaya" })).toBeVisible();
  await expect(dishes.getByRole("button", { name: "Open Braised pork" })).toHaveCount(0);

  // Edit mode: the save status is a chip on the photo, next to Editing.
  await page.goto(`/app?recipe=${kaya.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByText("Editing", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Autosaved /)).toBeVisible();
  await page.screenshot({ path: "../.verify/shots/recipe-edit-header.png" });

  // Adults only hides baby guidance on every page and survives a reload.
  expect((await page.request.post("/api/baby", { data: { birthMonth: month() } })).status()).toBe(201);
  const salted = await createRecipe(page, {
    title: "Salted porridge",
    ingredients: [{ name: "rice" }, { name: "salt" }],
    instructions: [{ content: "Boil rice in water" }, { content: "Add salt" }],
  });
  await page.goto(`/app?recipe=${salted.id}`);
  await expect(page.getByTestId("baby-fit-note")).toBeVisible();
  await page.locator("header").first().screenshot({ path: "../.verify/shots/header-baby-on.png" });
  await page.getByRole("button", { name: /Baby guidance on/ }).click();
  await expect(page.getByTestId("baby-fit-note")).toHaveCount(0);
  await page.locator("header").first().screenshot({ path: "../.verify/shots/header-baby-off.png" });
  await page.reload();
  await expect(page.getByRole("button", { name: /Adults only/ })).toBeVisible();
  await expect(page.getByTestId("baby-fit-note")).toHaveCount(0);
  await page.getByRole("button", { name: /Adults only/ }).click();
  await expect(page.getByTestId("baby-fit-note")).toBeVisible();
});

test("the round Add recipe button defaults to blue and white and can be changed in Profile", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Phone behaviour.");
  await signup(page, uniqueEmail(PREFIX), "UxNotes0101!", "Button Cook", { onboarded: true });
  await page.goto("/app");
  const addButton = page.getByRole("button", { name: "Add recipe" });
  await expect(addButton.locator("img")).toHaveAttribute("src", "/buttons/bluewhite.webp");
  // In line with the floating nav: same bottom edge.
  const nav = await page.getByRole("navigation", { name: "Primary" }).boundingBox();
  const fab = await addButton.boundingBox();
  expect(Math.abs((nav!.y + nav!.height) - (fab!.y + fab!.height))).toBeLessThan(3);
  await page.screenshot({ path: "../.verify/shots/add-button.png" });

  await page.getByRole("button", { name: /^Open profile for / }).first().click();
  await page.getByText("Hammered brass", { exact: true }).click();
  await expect(page.getByRole("radio", { name: "Hammered brass" })).toBeChecked();
  await expect(addButton.locator("img")).toHaveAttribute("src", "/buttons/brass.webp");
  await page.reload();
  await expect(page.getByRole("button", { name: "Add recipe" }).locator("img")).toHaveAttribute("src", "/buttons/brass.webp");
});
