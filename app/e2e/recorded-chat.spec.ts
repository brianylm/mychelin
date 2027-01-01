import path from "node:path";
import { mkdir } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import { cleanupUsers, signup, uniqueEmail } from "./helpers";

const PREFIX = "e2e-recorded-chat";
const shots = path.resolve(__dirname, "../../.verify/shots");
test.describe.configure({ timeout: 120_000 });
// Chromium's built-in beep stands in for the microphone.
test.use({
  permissions: ["microphone"],
  launchOptions: {
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  },
});
test.afterAll(async () => {
  await cleanupUsers(PREFIX);
});

async function openChat(page: Page) {
  await mkdir(shots, { recursive: true });
  await signup(page, uniqueEmail(PREFIX), "RecordedChat123!", "Chat Cook", { onboarded: false });
  await page.goto("/app");
  await page.getByRole("button", { name: /^A dish my family makes/ }).click();
  await expect(page.getByRole("dialog").getByText("What will you speak?")).toBeVisible({ timeout: 60_000 });
  return page.getByRole("dialog");
}

async function record(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Start recording" }).click();
  const consent = dialog.getByRole("button", { name: "Everyone agrees. Record" });
  await consent.click();
  await expect(dialog.getByRole("timer")).toHaveText("0:02", { timeout: 15_000 });
  await page.screenshot({ path: path.join(shots, "chat-recording.png"), scale: "css" });
  await dialog.getByRole("button", { name: "Stop recording" }).click();
}

test("a chat becomes a corrected transcript, then a recipe", async ({ page }) => {
  let languages = "";
  await page.route("**/api/capture/transcribe", async (route) => {
    languages = route.request().postDataBuffer()?.toString("latin1").match(/name="languages"\r\n\r\n([^\r]*)/)?.[1] ?? "";
    await route.fulfill({ json: { text: "Fry the galic, add two spoons of taucheo", provider: "openai" } });
  });
  let sentToExtract = "";
  await page.route("**/api/capture/extract", async (route) => {
    sentToExtract = route.request().postData() ?? "";
    await route.fulfill({
      json: { recipe: { title: "Taucheo fish", ingredients: [{ name: "garlic" }], instructions: [{ content: "Fry the garlic" }] } },
    });
  });
  await page.route("**/api/capture/conversation-assist", (route) =>
    route.fulfill({ json: { suggestedQuestions: ["How big is the spoon?"] } })
  );

  const dialog = await openChat(page);
  await dialog.getByRole("button", { name: /Hokkien/ }).click();
  await dialog.getByRole("button", { name: /English/ }).click();
  await page.screenshot({ path: path.join(shots, "chat-languages.png"), scale: "css" });
  await record(page);

  const heard = dialog.getByLabel("What Mychelin heard");
  await expect(heard).toHaveValue(/taucheo/, { timeout: 30_000 });
  expect(languages).toBe("hokkien,english");
  await heard.fill("Fry the garlic, add two spoons of taucheo");
  await page.screenshot({ path: path.join(shots, "chat-transcript.png"), scale: "css" });
  await dialog.getByRole("button", { name: "Make the recipe" }).click();
  await expect(dialog.getByText("How big is the spoon?")).toBeVisible();
  expect(sentToExtract).toContain("Fry the garlic, add");
  await page.screenshot({ path: path.join(shots, "chat-review.png"), scale: "css" });
  await dialog.getByRole("button", { name: "Save recipe" }).click();
  await expect(page.getByText("Recipe captured from conversation")).toBeVisible({ timeout: 30_000 });
  const recipes = (await (await page.request.get("/api/recipes")).json()) as Array<{ title: string; status: string }>;
  expect(recipes).toEqual([expect.objectContaining({ title: "Taucheo fish", status: "active" })]);
});

test("a failed upload keeps the audio through a reload, then retries", async ({ page }) => {
  let working = false;
  await page.route("**/api/capture/transcribe", (route) =>
    working
      ? route.fulfill({ json: { text: "Steam the fish", provider: "openai" } })
      : route.fulfill({ status: 503, json: { error: "Transcription is not set up yet." } })
  );
  const dialog = await openChat(page);
  await record(page);
  await expect(dialog.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 30_000 });
  await expect(dialog.getByRole("button", { name: "Make the recipe" })).toBeDisabled();

  await page.reload();
  await page.getByRole("button", { name: /^Open Untitled recipe/ }).or(page.getByRole("button", { name: /Live conversation/ })).first().click();
  if (!(await page.getByRole("dialog").isVisible())) await page.getByRole("button", { name: /Live conversation/ }).first().click();
  working = true;
  await page.getByRole("dialog").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("dialog").getByLabel("What Mychelin heard")).toHaveValue("Steam the fish", { timeout: 30_000 });
});
