import { expect, test, type Page } from "@playwright/test";
import { withFlag } from "./sampleTalk";

// K6: hand edits, "Looks good" on a flag, and the highlight on words Ennam inserted.

async function ownTalk(page: Page): Promise<string> {
  await page.goto("/#/talk/demo-ennam-pitch/draft");
  await page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Duplicate to edit" }).click();
  await expect(page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Type", exact: true })).toBeVisible();
  return page.url().match(/talk\/([^/]+)\/draft/)![1]!;
}

test("a hand edit saves the speaker's words, tagged, and survives a reload", async ({ page }) => {
  await ownTalk(page);
  const part = page.locator("#part-1");
  await part.getByRole("button", { name: "Edit part 2" }).click();
  const box = part.getByRole("textbox", { name: "Your words for part 2" });
  await box.fill("In my own words, this part is *shorter* now.");
  await part.getByRole("button", { name: "Save" }).click();
  await expect(part.locator(".prose")).toHaveText("In my own words, this part is shorter now.");
  await expect(part.getByText("Edited by you")).toBeVisible();
  await page.reload();
  await expect(page.locator("#part-1 .prose")).toHaveText("In my own words, this part is shorter now.");
  await expect(page.locator("#part-1").getByText("Edited by you")).toBeVisible();
});

test("clicking a part's words opens the editor, and Escape closes it", async ({ page }) => {
  await ownTalk(page);
  await page.locator("#part-0 .prose").click();
  const box = page.locator("#part-0").getByRole("textbox", { name: "Your words for part 1" });
  await expect(box).toBeFocused();
  await box.press("Escape");
  await expect(box).toHaveCount(0);
});

test("Looks good removes a flag", async ({ page }) => {
  await withFlag(page);
  await ownTalk(page);
  const flags = page.locator(".flag");
  const before = await flags.count();
  expect(before).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Looks good" }).first().click();
  await expect(flags).toHaveCount(before - 1);
});

test("words Ennam inserted are marked after a fix", async ({ page }) => {
  const id = await ownTalk(page);
  const client = await page.evaluate(() => localStorage.getItem("ennam-client-id"));
  // The fix call, answered by making a real change on the server, as the revise route would.
  await page.route("**/api/sessions/*/revise", async (route) => {
    const before = await page.request.get(`/api/sessions/${id}`, { headers: { "X-Client-Id": client! } });
    const text = ((await before.json()) as { latest_flow: { flow: { segments: { text: string }[] } } }).latest_flow.flow.segments[0]!.text;
    await page.request.put(`/api/sessions/${id}/segments/s1`, { headers: { "X-Client-Id": client!, "Content-Type": "application/json" }, data: { text: `Picture this moment. ${text}` } });
    await route.fulfill({ status: 201, json: { version: {}, flow: {}, message: {}, summary: "The opening starts with a picture.", changed_segment_ids: ["s1"] } });
  });
  await page.locator("#part-0").getByRole("button", { name: /Fix/ }).click();
  const dock = page.getByRole("region", { name: "Change the talk" });
  await dock.getByRole("textbox", { name: "Change the talk" }).fill("Start with a picture");
  await dock.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator("#part-0 mark.ins")).toHaveText("Picture this moment.");
});

test("Undo in Changes steps back one change at a time, and the list shows the newest first", async ({ page }) => {
  await ownTalk(page);
  const part = page.locator("#part-1");
  const prose = part.locator(".prose");
  const original = await prose.innerText();
  for (const text of ["First change.", "Second change."]) {
    await part.getByRole("button", { name: "Edit part 2" }).click();
    await part.getByRole("textbox", { name: "Your words for part 2" }).fill(text);
    await part.getByRole("button", { name: "Save" }).click();
    await expect(prose).toHaveText(text);
  }
  const changes = page.getByRole("list", { name: "Versions, newest first" });
  await expect(changes.locator("li").first()).toHaveText("Version 3 · You edited part 2");

  const panel = page.getByRole("complementary", { name: "Talk check" });
  await panel.getByRole("button", { name: "Undo" }).click();
  await expect(prose).toHaveText("First change.");
  await expect(changes.locator("li").first()).toHaveText("Version 4 · Back to version 2");
  await panel.getByRole("button", { name: "Undo" }).click();
  await expect(prose).toHaveText(original);
  await expect(panel.getByRole("button", { name: "Undo" })).toHaveCount(0);
});

// A hand-edited part has no marks; Practise the flow adds them before the Flow opens (the developer's report, 13 Dec).
test("Practise the flow marks a hand-edited part: stress on its terms, a new line per sentence, a dot after a question, the ending slowed", async ({ page }) => {
  await ownTalk(page);
  const part = page.locator("#part-1");
  await part.getByRole("button", { name: "Edit part 2" }).click();
  await part.getByRole("textbox", { name: "Your words for part 2" }).fill("I built the Ennam app for people like us. Is it a speaking coach? It listens to every rehearsal.");
  await part.getByRole("button", { name: "Save" }).click();
  await expect(part.getByText("Edited by you")).toBeVisible();

  await page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Practise the flow" }).click();
  await expect(page).toHaveURL(/\/flow$/);
  const second = page.locator("article.part").nth(1);
  await expect(second.locator(".st", { hasText: "Ennam app" })).toBeVisible();
  await expect(second.locator(".st", { hasText: "speaking coach" })).toBeVisible();
  await expect(second.locator(".ln")).toHaveCount(3);
  await expect(second.locator(".pulli")).toHaveCount(1);
  await expect(second.locator(".sl", { hasText: "rehearsal" })).toBeVisible();
  // One version, which Undo can take back.
  await page.goto(page.url().replace(/\/flow$/, "/draft"));
  await expect(page.getByText(/Ennam marked part/).first()).toBeVisible();
});
