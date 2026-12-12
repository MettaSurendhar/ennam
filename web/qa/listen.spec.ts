import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installFakeSpeech, removeSpeech } from "./fakeSpeech";

// docs/REHEARSAL.md §10.2, on the student demo.
const here = path.dirname(fileURLToPath(import.meta.url));
const talk = JSON.parse(fs.readFileSync(path.resolve(here, "../../server/src/seed/student-talk.json"), "utf8")) as { flow: { segments: { text: string }[] } };
const plain = (text: string): string => text.replace(/[*~]/g, "").replace(/\s\/\/?\s/g, " ").replace(/\s+/g, " ").trim();
const part = (n: number): string => plain(talk.flow.segments[n - 1]!.text);
const part2Short = part(2).replace(/\s*and at the end, the register is still wrong\.$/, "");

const stage = (page: Page) => page.getByRole("region", { name: "Rehearsal stage" });

test("listening paints gold, keeps red for the report, and a clean practice run marks the slip fixed", async ({ page }) => {
  test.setTimeout(60_000);
  expect(part2Short).not.toBe(part(2));
  await installFakeSpeech(page, [part(1), part2Short, part(3)]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await page.getByRole("button", { name: "Start rehearsal" }).click();

  // Gold words, and the current word moving.
  await expect(stage(page).locator(".w.ok").first()).toBeVisible();
  await expect(stage(page).locator(".w.cur")).toHaveCount(1, { timeout: 8_000 });
  // Part 2 is left unfinished and part 3 said: nothing turns red on the stage (REHEARSAL.md §7).
  // The progress bar has passed parts 1 to 3 (about a third of the talk).
  await expect(stage(page).locator(".w.ok", { hasText: "automatically" })).toBeVisible({ timeout: 8_000 });
  await expect.poll(async () => Number(await stage(page).getByRole("progressbar").getAttribute("aria-valuenow"))).toBeGreaterThanOrEqual(30);
  await expect(stage(page).locator(".w.bad")).toHaveCount(0);

  await page.getByRole("button", { name: /Stop and score/ }).click();
  await expect(page).toHaveURL(/\/report$/);
  // The report marks the missed words on the whole talk (§8.1).
  await expect(page.locator(".rv-part", { hasText: "Part 2" }).locator(".rv-miss", { hasText: "register" })).toBeVisible();
  await expect(page.locator(".ring b")).toHaveText(/^\d+$/);
  await expect(page.locator(".verdict")).not.toBeEmpty();
  await expect(page.getByRole("button", { name: "Practise part 2" })).toBeVisible();
  // Missed words sit in their part's row, with "Practise this part" (the separate slips card is gone).
  const slip = page.locator(".rv-part", { hasText: "Part 2" });
  await expect(slip).toContainText("register is still wrong");
  await expect(slip.getByRole("button", { name: "Practise this part" })).toBeVisible();

  // Practise part 2, say it fully: every word said, then back to the full report.
  await page.evaluate((text) => (window as unknown as { __fakeSpeech: { say: (t: string) => void } }).__fakeSpeech.say(text), part(2));
  await page.getByRole("button", { name: "Practise part 2" }).click();
  await expect(page).toHaveURL(/rehearse\?part=s2$/);
  await expect(stage(page)).toContainText("Rehearsing part 2");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(page).toHaveURL(/\/report$/, { timeout: 15_000 });
  await expect(page.locator(".verdict")).toHaveText("Every word said.");
  // The practice report stays one click away from the full report.
  await page.getByRole("button", { name: "Back to the full-talk report" }).click();
  await expect(page.locator(".rv-part", { hasText: "Part 2" })).toContainText("Fixed in practice");
  await page.getByRole("button", { name: /Part 2 practice/ }).click();
  await expect(page.locator(".verdict")).toHaveText("Every word said.");
});

test("pausing keeps every gold word, and Restart clears the stage", async ({ page }) => {
  await installFakeSpeech(page, [part(1)]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible({ timeout: 8_000 });
  const gold = await stage(page).locator(".w.ok").count();
  expect(gold).toBeGreaterThan(10);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(stage(page).getByRole("status").first()).toContainText("Paused");
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(stage(page).locator(".w.ok")).toHaveCount(gold);
  await page.getByRole("button", { name: /Restart/ }).click();
  await expect(stage(page).locator(".w.ok")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start rehearsal" })).toBeVisible();
});

test("with no speech recognition, the stage falls back to Auto-scroll and says why", async ({ page }) => {
  await removeSpeech(page);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await expect(stage(page)).toContainText("This browser can't listen. Use Chrome or Edge, or rehearse with Auto-scroll.");
  await expect(stage(page).getByRole("button", { name: /Auto-scroll/ })).toHaveAttribute("aria-pressed", "true");
  await expect(stage(page).getByRole("button", { name: /Listen/ })).toHaveAttribute("aria-pressed", "false");
});

// Delivery and missed words (REHEARSAL.md §6.1–6.2).
const opening = part(1); // "Good morning. Every class … not even there." with a full pause after "Good morning."
const afterGreeting = opening.replace(/^Good morning\.\s*/, "");

test("running straight through a full pause marks its dot red in the report, not on the stage", async ({ page }) => {
  test.setTimeout(45_000);
  await installFakeSpeech(page, [opening]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(stage(page).locator(".w.ok", { hasText: "there" })).toBeVisible({ timeout: 8_000 });
  await expect(stage(page).locator(".pulli.miss")).toHaveCount(0);
  await page.getByRole("button", { name: /Stop and score/ }).click();
  await expect(page.locator(".rv-part", { hasText: "Part 1" }).locator(".pulli.miss-static")).toHaveCount(1);
  // The numbers behind a note open with "Why?".
  await page.locator(".rv-part", { hasText: "Part 1" }).getByRole("button", { name: "Why?" }).first().click();
  await expect(page.locator(".rv-part", { hasText: "Part 1" })).toContainText("Hold it for 0.6 s or more");
  // The line gets a card: what was wrong, and a model to follow. No recording here, so no "Play yours";
  // no Gemini key, so the model is the browser's own voice.
  const coach = page.locator(".rv-part", { hasText: "Part 1" }).locator(".coach", { hasText: "No full pause at the dot" });
  await expect(coach).toBeVisible();
  await expect(coach.getByRole("button", { name: "Play yours" })).toHaveCount(0);
  await coach.getByRole("button", { name: "Play a model" }).click();
  // Which voice read it is a warning note that opens on click.
  await coach.getByRole("button", { name: "Browser voice" }).click();
  await expect(coach).toContainText("No Gemini key is set");
  const card = page.locator(".card", { hasText: "How you said it" });
  await expect(card).toContainText("Pauses at the dot");
  await expect(card).toContainText("Good morning");
  await expect(card).toContainText("Stress");
});

test("holding the full pause keeps the dot marigold in the report", async ({ page }) => {
  test.setTimeout(45_000);
  await installFakeSpeech(page, ["Good morning.", "[pause 1200]", afterGreeting]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(stage(page).locator(".w.ok", { hasText: "there" })).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: /Stop and score/ }).click();
  await expect(page.locator(".card", { hasText: "How you said it" })).toContainText("1 of 1 held");
  await expect(page.locator(".rv-part .pulli.miss-static")).toHaveCount(0);
});

test("words left unsaid stay white on the stage, can still be said, and are red only in the report", async ({ page }) => {
  test.setTimeout(45_000);
  await installFakeSpeech(page, ["Good morning.", "[pause 800]", "Every class in our college starts with five minutes of roll call, and some students answer for friends who are"]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(stage(page).locator(".w.ok", { hasText: "friends" })).toBeVisible({ timeout: 8_000 });
  await page.waitForTimeout(4_500); // longer than the old "moved on" wait: still nothing red
  await expect(stage(page).locator(".w.bad")).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { __fakeSpeech: { say: (t: string) => void } }).__fakeSpeech.say("not even there."));
  await expect(stage(page).locator(".w.ok", { hasText: "even" })).toBeVisible({ timeout: 8_000 });
  await page.getByRole("button", { name: /Stop and score/ }).click();
  // Said late, still counted; the parts never said are red in the report.
  await expect(page.locator(".rv-part", { hasText: "Part 1" }).locator(".rv-miss")).toHaveCount(0);
  await expect(page.locator(".rv-part", { hasText: "Part 2" }).locator(".rv-miss", { hasText: "attendance" })).toBeVisible();
});

test("hybrid: the browser's recogniser drives the stage, and without a microphone recording the report says so", async ({ page }) => {
  test.setTimeout(45_000);
  await installFakeSpeech(page, [opening]);
  await page.goto("/#/talk/demo-student-review/rehearse?stt=hybrid&debug=1");
  await expect(page.getByText("records the run in this browser")).toBeVisible();
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(stage(page).locator(".w.ok", { hasText: "there" })).toBeVisible({ timeout: 8_000 });
  await expect(stage(page)).toContainText("hybrid · sessions");
  await page.getByRole("button", { name: /Stop and score/ }).click();
  await expect(page.getByText("From what Ennam heard during the run: no audio was recorded")).toBeVisible();
});
