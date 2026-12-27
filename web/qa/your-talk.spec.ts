import { expect, test, type Page } from "@playwright/test";
import { installFakeSpeech } from "./fakeSpeech";

// "Your talk": a talk you already have, built part by part with your own names, then rehearsed or heard.

const OPENING = "Good morning, everyone. How many of you lost time to roll call today?";
const POINT = "Our app marks attendance with a QR code. We tested it with sixty students in one week.";
const CLOSING = "Thank you for listening. Please try it in your class this week.";

async function fill(page: Page): Promise<void> {
  await page.getByRole("textbox", { name: "Words of Opening" }).fill(OPENING);
  await page.getByRole("textbox", { name: "Name of part 2" }).fill("Why a QR code");
  await page.getByRole("textbox", { name: "Words of Why a QR code" }).fill(POINT);
  await page.getByRole("textbox", { name: "Words of Closing" }).fill(CLOSING);
}

test("Rehearse my talk: parts named and written by you, then straight to rehearsal", async ({ page }) => {
  await page.goto("/#/");
  await page.getByRole("button", { name: "Rehearse my talk" }).click();
  await expect(page.getByRole("heading", { name: "Your talk" })).toBeVisible();
  const rehearse = page.getByRole("button", { name: "Rehearse it" });
  await expect(rehearse).toBeDisabled();
  await fill(page);
  await page.getByRole("button", { name: "Add a part" }).click();
  await page.getByRole("textbox", { name: "Words of Part 2" }).fill("It takes one minute, and nobody can mark a friend.");
  await page.getByRole("button", { name: "Move Part 2 up" }).click();
  await expect(page.getByRole("textbox", { name: "Name of part 2" })).toHaveValue("Part 1");
  await page.getByRole("textbox", { name: "Title (optional)" }).fill("Roll call");
  await expect(page.getByText(/words, about 0:\d\d to say\./)).toBeVisible();
  await rehearse.click();
  await expect(page).toHaveURL(/#\/talk\/[^/]+\/rehearse$/);
  await page.goto(page.url().replace(/rehearse$/, "flow"));
  await expect(page.locator("article.part h3")).toHaveText(["Opening", "Part 1", "Why a QR code", "Closing"]);
  await expect(page.locator("article.part").nth(2)).toContainText("sixty students");
});

test("Listen to my talk: the talk starts playing as soon as it opens", async ({ page }) => {
  await page.addInitScript(() => {
    const calls: string[] = [];
    (window as unknown as { speechCalls: string[] }).speechCalls = calls;
    const fake = { speak: () => calls.push("speak"), cancel: () => calls.push("cancel"), pause: () => calls.push("pause"), resume: () => calls.push("resume"), getVoices: () => [] };
    Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
  });
  await page.goto("/#/");
  await page.getByRole("button", { name: "Listen to my talk" }).click();
  await fill(page);
  await page.getByRole("button", { name: "Listen to it" }).click();
  await expect(page).toHaveURL(/#\/talk\/[^/]+\/flow$/);
  await expect(page.getByRole("button", { name: /^(Pause|Getting the voice ready)/ }).first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { speechCalls: string[] }).speechCalls)).toContain("speak");
});

test("Say it writes what you say into that part, after what's there", async ({ page }) => {
  await installFakeSpeech(page, ["how many of you lost time to roll call today"]);
  await page.goto("/#/own");
  const opening = page.getByRole("textbox", { name: "Words of Opening" });
  await opening.fill("Good morning, everyone.");
  await page.getByRole("button", { name: "Say Opening" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Listening, in English." })).toBeVisible();
  await expect(opening).toHaveValue("Good morning, everyone. how many of you lost time to roll call today");
  await page.getByRole("button", { name: "Stop saying Opening" }).click();
  await expect(page.getByRole("button", { name: "Say Opening" })).toBeVisible();
});

test("a whole script pasted in fills the parts", async ({ page }) => {
  await page.goto("/#/own?then=listen");
  await expect(page.getByRole("button", { name: "Listen to it" })).toHaveClass(/primary/);
  await page.getByRole("button", { name: "Paste a whole script" }).click();
  await page.getByRole("textbox", { name: "Your whole script" }).fill(`${OPENING}\n\n${POINT}\n\n${CLOSING}`);
  await page.getByRole("button", { name: "Split into parts" }).click();
  await expect(page.getByRole("textbox", { name: "Words of Opening" })).toHaveValue(OPENING);
  await expect(page.getByRole("textbox", { name: "Words of Part 1" })).toHaveValue(POINT);
  await expect(page.getByRole("textbox", { name: "Words of Closing" })).toHaveValue(CLOSING);
  await expect(page.getByRole("button", { name: "Rehearse it" })).toBeEnabled();
});
