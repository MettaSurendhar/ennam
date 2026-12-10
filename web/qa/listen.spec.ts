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

test("listening paints gold and red, scores the run, and a clean practice run marks the slip fixed", async ({ page }) => {
  test.setTimeout(60_000);
  expect(part2Short).not.toBe(part(2));
  await installFakeSpeech(page, [part(1), part2Short, part(3)]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await page.getByRole("button", { name: "Start rehearsal" }).click();

  // Gold words, and the current word moving.
  await expect(stage(page).locator(".w.ok").first()).toBeVisible();
  await expect(stage(page).locator(".w.cur")).toHaveCount(1, { timeout: 8_000 });
  // A red word in part 2, and its dot marked missed.
  await expect(stage(page).locator(".w.bad", { hasText: "register" })).toBeVisible({ timeout: 8_000 });
  await expect(stage(page).locator('[data-tk="1"]')).toHaveClass("miss");
  await expect(stage(page).locator('[data-tk="0"]')).toHaveClass("done");

  await page.getByRole("button", { name: /Stop and score/ }).click();
  await expect(page).toHaveURL(/\/report$/);
  await expect(page.locator(".ring b")).toHaveText(/^\d+$/);
  await expect(page.locator(".verdict")).not.toBeEmpty();
  await expect(page.getByRole("button", { name: "Practise part 2" })).toBeVisible();
  const slip = page.locator(".mi", { hasText: "Part 2" });
  await expect(slip).toContainText("register is still wrong");

  // Practise part 2, say it fully: every word said, then back to the full report.
  await page.evaluate((text) => (window as unknown as { __fakeSpeech: { say: (t: string) => void } }).__fakeSpeech.say(text), part(2));
  await page.getByRole("button", { name: "Practise part 2" }).click();
  await expect(page).toHaveURL(/rehearse\?part=s2$/);
  await expect(stage(page)).toContainText("Rehearsing part 2");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(page).toHaveURL(/\/report$/, { timeout: 15_000 });
  await expect(page.locator(".verdict")).toHaveText("Every word said.");
  await page.getByRole("button", { name: "Back to the full-talk report" }).click();
  await expect(page.locator(".mi", { hasText: "Part 2" })).toContainText("Fixed in practice");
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

test("with no speech recognition, the stage falls back to the timer and says why", async ({ page }) => {
  await removeSpeech(page);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await expect(stage(page)).toContainText("This browser can't listen. Use Chrome or Edge, or rehearse with the timer.");
  await expect(stage(page).getByRole("button", { name: /Timer/ })).toHaveAttribute("aria-pressed", "true");
  await expect(stage(page).getByRole("button", { name: /Listen/ })).toHaveAttribute("aria-pressed", "false");
});

// Delivery and missed words (REHEARSAL.md §6.1–6.2).
const opening = part(1); // "Good morning. Every class … not even there." with a full pause after "Good morning."
const afterGreeting = opening.replace(/^Good morning\.\s*/, "");

test("running straight through a full pause turns its dot red, and the report says so", async ({ page }) => {
  test.setTimeout(45_000);
  await installFakeSpeech(page, [opening]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(stage(page).locator(".pulli.miss").first()).toBeVisible({ timeout: 8_000 });
  await expect(page.getByRole("button", { name: /Stop and score/ })).toBeVisible({ timeout: 8_000 });
  await page.getByRole("button", { name: /Stop and score/ }).click();
  const card = page.locator(".card", { hasText: "How you said it" });
  await expect(card).toContainText("Pauses at the dot");
  await expect(card).toContainText("Good morning");
  await expect(card).toContainText("Stress");
});

test("holding the full pause keeps the dot marigold", async ({ page }) => {
  test.setTimeout(45_000);
  await installFakeSpeech(page, ["Good morning.", "[pause 1200]", afterGreeting]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(stage(page).locator(".pulli.held").first()).toBeVisible({ timeout: 10_000 });
  await expect(stage(page).locator(".pulli.miss")).toHaveCount(0);
});

test("leaving a line unfinished turns its remaining words red, before you say anything else", async ({ page }) => {
  test.setTimeout(45_000);
  await installFakeSpeech(page, ["Good morning.", "[pause 800]", "Every class in our college starts with five minutes of roll call, and some students answer for friends who are"]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(page.getByRole("button", { name: /Stop and score/ })).toBeVisible({ timeout: 8_000 });
  await expect(stage(page).locator(".w.bad", { hasText: "even" })).toBeVisible({ timeout: 8_000 });
  await expect(stage(page).locator(".w.bad", { hasText: /^not$/ })).toBeVisible();
  await page.evaluate(() => (window as unknown as { __fakeSpeech: { say: (t: string) => void } }).__fakeSpeech.say("not even there."));
  await expect(stage(page).locator(".w.ok", { hasText: "even" })).toBeVisible({ timeout: 8_000 });
});
