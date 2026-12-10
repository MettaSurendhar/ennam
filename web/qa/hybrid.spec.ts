import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installFakeSpeech } from "./fakeSpeech";

// docs/REHEARSAL.md §4.3: with a (fake) microphone, the run is recorded while the browser's
// recogniser drives the stage, and the recording goes to the careful pass after Stop.
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }, permissions: ["microphone"] });

const here = path.dirname(fileURLToPath(import.meta.url));
const talk = JSON.parse(fs.readFileSync(path.resolve(here, "../../server/src/seed/student-talk.json"), "utf8")) as { flow: { segments: { text: string }[] } };
const opening = talk.flow.segments[0]!.text.replace(/[*~]/g, "").replace(/\s\/\/?\s/g, " ").replace(/\s+/g, " ").trim();
const stage = (page: Page) => page.getByRole("region", { name: "Rehearsal stage" });

test("the run is recorded alongside the recogniser, and goes to the careful pass after Stop", async ({ page }) => {
  test.setTimeout(45_000);
  await installFakeSpeech(page, [opening]);
  await page.goto("/#/talk/demo-student-review/rehearse?stt=hybrid");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(stage(page).locator(".w.ok", { hasText: "there" })).toBeVisible({ timeout: 8_000 });
  await page.getByRole("button", { name: /Stop and score/ }).click();
  // No Deepgram key on the test server: the pass is tried, and the report says why it wasn't used.
  await expect(page.getByText(/careful pass failed \(No Deepgram key is set\.\)/)).toBeVisible();
});
