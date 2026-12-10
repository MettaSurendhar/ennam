import { expect, test, type Page } from "@playwright/test";

// The fix dock and Hear, after the developer's manual test on 10 Dec (K6).

async function ownTalk(page: Page): Promise<void> {
  await page.goto("/#/talk/demo-student-review/draft");
  await page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Duplicate to edit" }).click();
  await expect(page.getByRole("region", { name: "Change the talk" }).getByRole("textbox", { name: "Change the talk" })).toBeVisible();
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
