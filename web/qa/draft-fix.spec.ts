import { expect, test, type Page } from "@playwright/test";

// The fix dock and Hear, after the developer's manual test on 10 Dec (K6).

async function ownTalk(page: Page): Promise<void> {
  await page.goto("/#/talk/demo-student-review/draft");
  await page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Duplicate to edit" }).click();
  await expect(page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Type", exact: true })).toBeVisible();
}

test("fixes for two parts keep their own words, and one Apply sends both", async ({ page }) => {
  const sent: { instruction: string; segment_id?: string }[] = [];
  await page.route("**/api/sessions/*/revise", async (route) => {
    sent.push(route.request().postDataJSON() as { instruction: string; segment_id?: string });
    await route.fulfill({ status: 201, json: { version: {}, flow: {}, message: {} } });
  });
  await ownTalk(page);
  const dock = page.getByRole("region", { name: "Change the talk" });
  const box = dock.getByRole("textbox", { name: "Change the talk" });

  await page.locator("#part-1").getByRole("button", { name: /Fix/ }).click();
  await box.fill("Don't mention the CAD assistant");
  await page.locator("#part-3").getByRole("button", { name: /Fix/ }).click();
  await expect(box).toHaveValue("");
  await box.fill("End on why it matters");

  const chips = dock.getByRole("group", { name: "Parts to change" });
  await expect(chips.getByRole("button", { name: /^Part \d/ })).toHaveCount(2);
  await chips.getByRole("button", { name: /^Part 2/ }).click();
  await expect(box).toHaveValue("Don't mention the CAD assistant");

  await dock.getByRole("button", { name: "Apply 2" }).click();
  await expect(dock.getByRole("status")).toContainText(/Changed part 2, .* and part 4, /);
  expect(sent).toEqual([
    { instruction: "Don't mention the CAD assistant", segment_id: "s2" },
    { instruction: "End on why it matters", segment_id: "s4" },
  ]);
  await expect(chips).toHaveCount(0);
});

test("a part's chip can be removed without losing the others", async ({ page }) => {
  await ownTalk(page);
  const dock = page.getByRole("region", { name: "Change the talk" });
  await page.locator("#part-0").getByRole("button", { name: /Fix/ }).click();
  await dock.getByRole("textbox", { name: "Change the talk" }).fill("A question");
  await page.locator("#part-2").getByRole("button", { name: /Fix/ }).click();
  await dock.getByRole("button", { name: "Don't change part 3" }).click();
  await expect(dock.getByRole("group", { name: "Parts to change" }).getByRole("button", { name: /^Part \d/ })).toHaveCount(1);
  await expect(dock.getByRole("textbox", { name: "Change the talk" })).toHaveValue("A question");
});

test("the change notice goes by itself, but stays while the pointer is on it", async ({ page }) => {
  await page.clock.install();
  await page.route("**/api/sessions/*/revise", (route) => route.fulfill({ status: 201, json: { version: {}, flow: {}, message: {} } }));
  await ownTalk(page);
  const dock = page.getByRole("region", { name: "Change the talk" });
  await dock.getByRole("button", { name: "Type", exact: true }).click();
  await dock.getByRole("textbox", { name: "Change the talk" }).fill("Simpler words");
  await dock.getByRole("button", { name: "Apply" }).click();
  const notice = dock.getByRole("status");
  await expect(notice).toBeVisible();

  await notice.hover();
  await page.clock.runFor(8000);
  await expect(notice).toBeVisible();
  await page.mouse.move(0, 0);
  await page.clock.runFor(7000);
  await expect(notice).toHaveCount(0);
});

test("when Ennam asks back, the question shows and the fix stays in the input", async ({ page }) => {
  const sent: string[] = [];
  await page.route("**/api/sessions/*/revise", async (route) => {
    sent.push((route.request().postDataJSON() as { instruction: string }).instruction);
    await route.fulfill(sent.length === 1
      ? { status: 200, json: { ask: "What accuracy did you reach?" } }
      : { status: 201, json: { version: {}, flow: {}, message: {}, summary: "The proof now gives the accuracy.", changed_segment_ids: ["s3"] } });
  });
  await ownTalk(page);
  const dock = page.getByRole("region", { name: "Change the talk" });
  const box = dock.getByRole("textbox", { name: "Change the talk" });
  await page.locator("#part-2").getByRole("button", { name: /Fix/ }).click();
  await box.fill("Add our accuracy number");
  await dock.getByRole("button", { name: "Apply" }).click();

  const ask = dock.getByRole("alert");
  await expect(ask).toContainText("What accuracy did you reach?");
  await expect(box).toHaveValue("Add our accuracy number");
  await ask.getByRole("button", { name: "Type answer" }).click();
  await expect(box).toBeFocused();
  await box.press("End");
  await box.pressSequentially(": it was 92 percent");
  await dock.getByRole("button", { name: "Apply" }).click();

  await expect(dock.getByRole("status")).toContainText("The proof now gives the accuracy.");
  await expect(dock.getByRole("alert")).toHaveCount(0);
  expect(sent).toEqual(["Add our accuracy number", "Add our accuracy number: it was 92 percent"]);
});

test("the dock has a mic to say the change", async ({ page }) => {
  await ownTalk(page);
  await expect(page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Say the change" })).toBeVisible();
});

test("Hear plays, pauses and resumes a part", async ({ page }) => {
  await page.addInitScript(() => {
    const calls: string[] = [];
    (window as unknown as { speechCalls: string[] }).speechCalls = calls;
    const fake = {
      speak: () => calls.push("speak"), cancel: () => calls.push("cancel"),
      pause: () => calls.push("pause"), resume: () => calls.push("resume"), getVoices: () => [],
    };
    Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
  });
  await page.goto("/#/talk/demo-student-review/flow");
  await page.getByRole("button", { name: "Hear part 1" }).click();
  await page.getByRole("button", { name: "Pause part 1" }).click();
  await page.getByRole("button", { name: "Resume part 1" }).click();
  await expect(page.getByRole("button", { name: "Pause part 1" })).toBeVisible();
  await page.getByRole("button", { name: "Stop part 1" }).click();
  await expect(page.getByRole("button", { name: "Hear part 1" })).toBeVisible();
  const calls = await page.evaluate(() => (window as unknown as { speechCalls: string[] }).speechCalls);
  expect(calls).toEqual(expect.arrayContaining(["speak", "pause", "resume"]));
});

test("when the AI is busy, the dock says so and Try again sends the fix again", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/sessions/*/revise", async (route) => {
    calls += 1;
    await route.fulfill(calls === 1
      ? { status: 503, json: { error: { code: "PROVIDER_BUSY", message: "The AI service is busy. Try again in a moment." } } }
      : { status: 201, json: { version: {}, flow: {}, message: {}, summary: "Simpler words throughout.", changed_segment_ids: ["s1"] } });
  });
  await ownTalk(page);
  const dock = page.getByRole("region", { name: "Change the talk" });
  await dock.getByRole("button", { name: "Type", exact: true }).click();
  await dock.getByRole("textbox", { name: "Change the talk" }).fill("Simpler words");
  await dock.getByRole("button", { name: "Apply" }).click();
  const alert = dock.getByRole("alert");
  await expect(alert).toContainText("The AI service is busy. Try again in a moment.");
  await expect(alert).not.toContainText("org_");
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(dock.getByRole("status")).toContainText("Simpler words throughout.");
  expect(calls).toBe(2);
});

test("double-tap and hold Space records the change, and letting go writes it in the bar, to edit with the pencil", async ({ page }) => {
  // A silent microphone, and speech recognition that hears one line, with resultIndex as browsers send it.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;
    class Heard {
      continuous = false; interimResults = false; lang = "";
      onresult: ((e: unknown) => void) | null = null; onerror: (() => void) | null = null; onend: (() => void) | null = null;
      start() {
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: "make the opening a question", confidence: 0.9 }], { isFinal: true })] }), 100);
      }
      stop() { setTimeout(() => this.onend?.(), 50); }
      abort() { this.stop(); }
    }
    Object.assign(window, { SpeechRecognition: Heard, webkitSpeechRecognition: Heard });
  });
  await ownTalk(page);
  const dock = page.getByRole("region", { name: "Change the talk" });
  await expect(dock.getByText("Double-tap and hold Space to talk")).toBeVisible();
  await dock.getByRole("button", { name: "Type", exact: true }).click();
  const box = dock.getByRole("textbox", { name: "Change the talk" });

  // Space in the box types a space; it doesn't record.
  await box.focus();
  await page.keyboard.type("A B");
  await expect(box).toHaveValue("A B");
  await box.fill("");
  await box.blur();

  await page.keyboard.press("Space");
  await page.keyboard.down("Space");
  await expect(dock.getByRole("button", { name: /^Stop/ })).toBeVisible();
  await page.waitForTimeout(600);
  await page.keyboard.up("Space");
  await expect(box).toHaveValue("make the opening a question");
  await expect(dock.getByRole("button", { name: "Edit the change" })).toBeVisible();
  await expect(dock.getByRole("button", { name: "Say the change" })).toBeVisible();
});
