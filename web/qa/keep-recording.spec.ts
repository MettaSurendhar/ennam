import { test, expect, type Page } from "@playwright/test";
import { installFakeSpeech } from "./fakeSpeech";

// A recording keeps going when you move to another page (the developer's request, 13 Dec): it stops only on
// Stop or when Space is let go, and its words go to the talk it started on.
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }, permissions: ["microphone"] });

const say = (page: Page, text: string) =>
  page.evaluate((t) => (window as unknown as { __fakeSpeech: { say: (s: string) => void } }).__fakeSpeech.say(t), text);
const dock = (page: Page) => page.getByRole("toolbar", { name: "Your brief and the draft" });

test("recording a brief goes on while you visit Home, and Stop saves all of it", async ({ page }) => {
  test.setTimeout(45_000);
  await installFakeSpeech(page, []);
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await expect(page).toHaveURL(/\/prepare$/);
  const talk = page.url();
  await dock(page).getByRole("button", { name: "Start speaking" }).click();
  await expect(dock(page).getByRole("button", { name: "Stop recording" })).toBeVisible();
  await say(page, "Naan en project pathi oru talk pannanum");

  await page.getByRole("link", { name: "Ennam, all talks" }).click();
  await expect(page.getByRole("heading", { name: "Your talks" })).toBeVisible();
  await say(page, "professors munnadi one minute");
  await page.waitForTimeout(1500);
  await page.goto(talk);

  await expect(dock(page).getByRole("button", { name: "Stop recording" })).toBeVisible();
  await dock(page).getByRole("button", { name: "Stop recording" }).click();
  await expect(page.locator(".bubble.you")).toContainText("Naan en project pathi oru talk pannanum");
  await expect(page.locator(".bubble.you")).toContainText("professors munnadi one minute");
});

test("a held Space keeps recording on another page, and letting go there saves the brief", async ({ page }) => {
  test.setTimeout(45_000);
  // Queued before the recording starts: the fake ends an empty session after 300 ms, which can cut a line said into it.
  await installFakeSpeech(page, ["Hostel food waste pathi oru talk"]);
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await expect(page).toHaveURL(/\/prepare$/);
  const talk = page.url();
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("Space");
  await page.keyboard.down("Space");
  await expect(dock(page).getByRole("button", { name: "Stop recording" })).toBeVisible({ timeout: 5000 });

  await page.getByRole("link", { name: "Ennam, all talks" }).click();
  await expect(page.getByRole("heading", { name: "Your talks" })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.keyboard.up("Space");

  await page.goto(talk);
  await expect(page.locator(".bubble.you")).toContainText("Hostel food waste pathi oru talk");
  await expect(dock(page).getByRole("button", { name: "Stop recording" })).toHaveCount(0);
});

// Each recording starts fresh: what you say now, never the last recording's words (the developer's report, 13 Dec).
test("Say it again records only what is said now", async ({ page }) => {
  test.setTimeout(45_000);
  await installFakeSpeech(page, ["Naan en project pathi pesanum"]);
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await expect(page).toHaveURL(/\/prepare$/);
  await dock(page).getByRole("button", { name: "Start speaking" }).click();
  await page.waitForTimeout(1200);
  await dock(page).getByRole("button", { name: "Stop recording" }).click();
  await expect(page.locator(".bubble.you")).toContainText("Naan en project pathi pesanum");

  await dock(page).getByRole("button", { name: "Say it again" }).click();
  await expect(dock(page).getByRole("button", { name: "Stop recording" })).toBeVisible();
  await say(page, "Hostel food waste pathi oru talk");
  await page.waitForTimeout(1200);
  await dock(page).getByRole("button", { name: "Stop recording" }).click();
  await expect(page.locator(".bubble.you")).toContainText("Hostel food waste pathi oru talk");
  await expect(page.locator(".bubble.you")).not.toContainText("Naan en project");
});
