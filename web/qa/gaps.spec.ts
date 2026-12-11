import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
import { installFakeSpeech } from "./fakeSpeech";

// The gaps after the new look: the Voice dock's centre mic and hold Space on Prepare, Space on Home,
// "Hear the missed words" in the report, and a Rehearse stage that fits the screen.
const here = path.dirname(fileURLToPath(import.meta.url));
const talk = JSON.parse(fs.readFileSync(path.resolve(here, "../../server/src/seed/student-talk.json"), "utf8")) as { flow: { segments: { text: string }[] } };
// Prepare's recorder asks for the microphone first: give it a fake one, as hybrid.spec.ts does.
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }, permissions: ["microphone"] });
const plain = (text: string): string => text.replace(/[*~]/g, "").replace(/\s\/\/?\s/g, " ").replace(/\s+/g, " ").trim();

test("Space on Home starts a talk, and holding Space on Prepare records through the dock's mic", async ({ page }) => {
  await installFakeSpeech(page, []);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Space");
  await expect(page).toHaveURL(/\/prepare$/);
  const dock = page.getByRole("toolbar", { name: "Your brief and the draft" });
  await expect(dock.getByRole("button", { name: "Start speaking" })).toBeVisible();
  await expect(dock.getByRole("button", { name: /Draft my talk/ })).toBeVisible();
  await page.keyboard.press("Space");
  await page.keyboard.down("Space");
  await expect(dock.getByRole("button", { name: "Stop recording" })).toBeVisible({ timeout: 5000 });
  await page.keyboard.up("Space");
  await expect(dock.getByRole("button", { name: "Stop recording" })).toHaveCount(0, { timeout: 5000 });
});

test("a sample's Prepare has no mic in its dock, only See the draft", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/prepare");
  const dock = page.getByRole("toolbar", { name: "Your brief and the draft" });
  await expect(dock.getByRole("button", { name: /See the draft/ })).toBeVisible();
  await expect(dock.getByRole("button", { name: "Start speaking" })).toHaveCount(0);
});

test("the report offers Hear the missed words on a part with missed words", async ({ page }) => {
  test.setTimeout(60_000);
  await installFakeSpeech(page, [plain(talk.flow.segments[0]!.text), plain(talk.flow.segments[2]!.text)]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(page.locator(".w.ok").first()).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: /Stop and score/ }).click();
  await expect(page.locator(".ring b")).toHaveText(/^\d+$/, { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Hear the missed words in part 2" })).toBeVisible();
});

test("on Rehearse the stage's controls fit a laptop screen without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/talk/demo-student-review/rehearse");
  const start = page.getByRole("button", { name: "Start rehearsal" });
  await expect(start).toBeVisible();
  const box = await start.boundingBox();
  expect(box && box.y + box.height).toBeLessThanOrEqual(900);
});

test("the student sample shows what Ennam understood (K2), read only, and a copy can answer", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/prepare");
  await expect(page.getByText("Here's what I understood")).toBeVisible();
  await expect(page.getByText("Ennam named the talk")).toBeVisible();
  const asks = page.getByRole("list", { name: "Ennam asks" });
  await expect(asks.getByRole("listitem")).toHaveCount(1);
  await expect(asks.getByRole("button", { name: "Type answer" })).toBeDisabled();
  await expect(page.getByRole("group", { name: "What kind of talk" }).getByRole("button").first()).toBeDisabled();

  await page.getByRole("button", { name: "Duplicate to edit" }).click();
  await page.getByRole("button", { name: "Prepare" }).click();
  await expect(page.getByRole("list", { name: "Ennam asks" }).getByRole("button", { name: "Type answer" })).toBeEnabled();
});
