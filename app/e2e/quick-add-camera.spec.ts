import path from "node:path";
import { test, expect } from "@playwright/test";
import { cleanupUsers, signup, uniqueEmail } from "./helpers";

// B, 2027-01-03: starting a recipe with a photo took three taps. Now + opens
// the camera; the shutter goes straight to "Put it on a plate".
const PREFIX = "e2e-quick-add";
const shots = path.resolve(__dirname, "../../.verify/shots");
// Chromium's built-in test pattern stands in for the camera.
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  },
});
test.afterAll(async () => {
  await cleanupUsers(PREFIX);
});

test("+ opens the camera and the shutter goes straight to the plate step", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Phone behaviour.");
  test.setTimeout(90_000);
  await signup(page, uniqueEmail(PREFIX), "QuickAdd123!", "Quick Cook", { onboarded: true });
  await page.goto("/app");
  await page.getByRole("button", { name: "Add recipe" }).click();
  const sheet = page.getByRole("dialog", { name: "Add a recipe" });
  await expect
    .poll(() => sheet.getByLabel("Camera", { exact: true }).evaluate((video: HTMLVideoElement) => video.videoWidth))
    .toBeGreaterThan(0);
  await expect(sheet.getByRole("button", { name: "Write or paste recipe" })).toBeVisible();
  await page.screenshot({ path: path.join(shots, "quick-add-camera.png"), scale: "css" });
  await sheet.getByRole("button", { name: "Take photo" }).click();
  await expect(page.getByText("Put it on a plate")).toBeVisible({ timeout: 30_000 });
  await expect(sheet).toHaveCount(0);
});
