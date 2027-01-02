import path from "node:path";
import { mkdir } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import { cleanupUsers, createRecipe, signup, uniqueEmail } from "./helpers";

const PREFIX = "e2e-photo-dish";
const shots = path.resolve(__dirname, "../../.verify/shots");
test.describe.configure({ timeout: 120_000 });
test.afterAll(async () => {
  await cleanupUsers(PREFIX);
});

// A drawn, synthetic "dish": no real photo in the repo.
async function drawDish(page: Page): Promise<Buffer> {
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1200;
    const g = canvas.getContext("2d")!;
    g.fillStyle = "#8a4a1f";
    g.fillRect(0, 0, 900, 1200);
    for (let i = 0; i < 260; i += 1) {
      g.fillStyle = ["#d98a35", "#c06a25", "#e6a651", "#4d7a35"][i % 4];
      g.beginPath();
      g.ellipse((i * 137) % 900, (i * 211) % 1200, 60, 38, i, 0, 7);
      g.fill();
    }
    return canvas.toDataURL("image/png").split(",")[1];
  });
  return Buffer.from(data, "base64");
}

async function start(page: Page) {
  await mkdir(shots, { recursive: true });
  await signup(page, uniqueEmail(PREFIX), "PhotoDish123!", "Photo Cook");
  // Uploads need Vercel Blob, which local verification does not have.
  let uploads = 0;
  await page.route("**/api/recipes/*/photos", (route) => {
    if (route.request().method() === "POST") {
      uploads += 1;
      return route.fulfill({ status: 201, json: { id: 1, blobUrl: "https://example.com/dish.jpg" } });
    }
    return route.fulfill({ json: { success: true } });
  });
  return () => uploads;
}

const recipesOf = async (page: Page) =>
  (await (await page.request.get("/api/recipes")).json()) as Array<{ id: number; title: string; status: string; hasRecipe: boolean; plate: { plate: string; zoom: number } | null }>;

test("photo, plate, clashing name, then the recipe", async ({ page }) => {
  const uploads = await start(page);
  await createRecipe(page, { title: "Fried chicken" });
  await page.goto("/app");
  await page.getByRole("button", { name: "Add a dish", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Start with a photo")).toBeVisible();
  await page.screenshot({ path: path.join(shots, "photo-dish-start.png"), scale: "css" });

  await dialog.getByLabel("Choose from your photos").setInputFiles({
    name: "dish.png", mimeType: "image/png", buffer: await drawDish(page),
  });
  await expect(dialog.getByText("Put it on a plate")).toBeVisible();
  await dialog.getByRole("radio", { name: "Nyonya phoenix plate" }).check({ force: true });
  await dialog.getByRole("slider", { name: "Zoom" }).fill("1.6");
  // The photographic plate is an image: wait until it has really loaded.
  await expect
    .poll(() => dialog.locator('img[src="/vessels/nyonya-plate.webp"]').first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
    .toBe(true);
  await page.screenshot({ path: path.join(shots, "photo-dish-plate.png"), scale: "css" });
  await dialog.getByRole("button", { name: "Name this dish" }).click();

  await dialog.getByLabel("What do you call it?").fill("fried chicken");
  await expect(dialog.getByText("You already have a dish with this name")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Save with the same name" })).toBeVisible();
  const twin = await dialog.getByText("Fried chicken", { exact: true }).boundingBox();
  expect(twin!.height).toBeLessThan(30); // the name stays on one line
  await page.screenshot({ path: path.join(shots, "photo-dish-name.png"), scale: "css" });
  await dialog.getByRole("button", { name: "Mum's fried chicken" }).click();
  await expect(dialog.getByText("You have a dish with a similar name")).toBeVisible();
  await dialog.getByRole("button", { name: "Save dish" }).click();

  await expect(dialog.getByText("How is it made?")).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: path.join(shots, "photo-dish-saved.png"), scale: "css" });
  expect(uploads()).toBe(1);
  const saved = (await recipesOf(page)).find((recipe) => recipe.title === "Mum's fried chicken");
  expect(saved).toMatchObject({ hasRecipe: false, plate: { plate: "nyonya-plate", zoom: 1.6 } });

  await dialog.getByRole("button", { name: "Talk it through" }).click();
  await expect(page.getByRole("dialog").getByText("What will you speak?")).toBeVisible({ timeout: 30_000 });
});

test("a failed plate save retries without a second dish", async ({ page }) => {
  await start(page);
  let failures = 1;
  await page.route("**/api/recipes/*/plate", (route) =>
    failures-- > 0 ? route.fulfill({ status: 500, json: { error: "The plate didn't save. Try again." } }) : route.continue()
  );
  await page.goto("/app");
  await page.getByRole("button", { name: "Add your first dish" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "I don't have a photo yet" }).click();
  await dialog.getByRole("button", { name: "Name this dish" }).click();
  await dialog.getByLabel("What do you call it?").fill("Bawan");
  await dialog.getByRole("button", { name: "Save dish" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("The plate didn't save. Try again.");
  await dialog.getByRole("button", { name: "Save dish" }).click();
  await expect(dialog.getByText("How is it made?")).toBeVisible({ timeout: 30_000 });
  expect((await recipesOf(page)).filter((recipe) => recipe.title === "Bawan")).toHaveLength(1);
  await dialog.getByRole("button", { name: "Later" }).click();
  await expect(page.getByRole("button", { name: "Open Bawan" })).toContainText("No recipe yet");
});

test("the collection shows every dish on a plate", async ({ page }) => {
  await start(page);
  for (const title of ["Bawan", "Onion chicken", "Herbal chicken", "Tomato egg", "Sambal kangkong", "Steamed fish", "Hainanese chicken rice with ginger sauce", "炸鸡"]) {
    await createRecipe(page, { title });
  }
  await page.goto("/app");
  await expect(page.getByRole("list", { name: "Your dishes" }).getByRole("button")).toHaveCount(8);
  const dismiss = page.getByRole("button", { name: "Not now — keep the mission for later" });
  await expect(dismiss).toBeVisible();
  await dismiss.click();
  await page.screenshot({ path: path.join(shots, "collection.png"), scale: "css" });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test("another user cannot restyle someone's dish", async ({ page, browser }) => {
  await start(page);
  const recipe = await createRecipe(page, { title: "Private dish" });
  const context = await browser.newContext();
  const other = await context.newPage();
  await signup(other, uniqueEmail(PREFIX), "PhotoDish123!", "Other Cook");
  const response = await other.request.put(`http://localhost:3100/api/recipes/${recipe.id}/plate`, { data: { plate: "enamel-plate" } });
  expect(response.status()).toBe(404);
  await context.close();
});
