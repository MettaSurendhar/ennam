import { expect, test, type Page } from "@playwright/test";

// The open beta: your own script straight to rehearsal, talks that survive a wiped server, and the free limits.

const SCRIPT = "Good morning, everyone. How many of you lost time to roll call today?\n\nOur app marks attendance with a QR code. We tested it with 60 students, and it took one minute.\n\nThank you for listening. Please try it in your class.";

async function pasteScript(page: Page, title: string): Promise<string> {
  await page.goto("/");
  await page.getByRole("button", { name: "Paste my script" }).click();
  await page.getByRole("textbox", { name: /Title/ }).fill(title);
  await page.getByRole("textbox", { name: "Your script, in English" }).fill(SCRIPT);
  await page.getByRole("button", { name: "Rehearse it" }).click();
  await expect(page).toHaveURL(/\/rehearse$/);
  return /talk\/([^/]+)/.exec(page.url())![1]!;
}

/** The server loses everything it held of this talk: gone from its database, and the database is a new one. */
async function wipe(page: Page, id: string): Promise<void> {
  const client = await page.evaluate(() => localStorage.getItem("ennam-client-id")!);
  expect((await page.request.delete(`/api/sessions/${id}`, { headers: { "X-Client-Id": client } })).status()).toBe(204);
  await page.route("**/api/health", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...await response.json(), db: "a-new-database" } });
  });
}
test.afterEach(async ({ page }) => { await page.unrouteAll({ behavior: "ignoreErrors" }); });

/** The browser's copy is made a moment after each change. */
const copied = (page: Page, id: string) => page.waitForResponse((r) => r.url().endsWith(`/api/sessions/${id}/backup`) && r.ok());

test("Paste my script: every word kept, ready to rehearse, with marks", async ({ page }) => {
  await page.goto("/#/script");
  const go = page.getByRole("button", { name: "Rehearse it" });
  await page.getByRole("textbox", { name: "Your script, in English" }).fill("Hello there.");
  await expect(page.getByText("2 of at least 20 words.")).toBeVisible();
  await expect(go).toBeDisabled();
  const id = await pasteScript(page, "Roll call");
  await expect(page.getByRole("button", { name: "Start rehearsal" })).toBeVisible();
  await page.goto(`/#/talk/${id}/draft`);
  await expect(page.locator("article.part")).toHaveCount(3);
  await expect(page.locator("article.part").nth(1)).toContainText("We tested it with 60 students, and it took one minute.");
});

test("a talk the server lost comes back when the page is opened again", async ({ page }) => {
  await page.goto("/");
  const copy = page.waitForResponse((r) => r.url().endsWith("/backup") && r.ok());
  const id = await pasteScript(page, "Kept safe");
  await copy;
  await wipe(page, id);
  await page.goto("/");
  await page.reload();
  await expect(page.getByText("Your saved talks are back.")).toBeVisible();
  await page.getByRole("button", { name: "Open Kept safe" }).click();
  await page.goto(`/#/talk/${id}/draft`);
  await expect(page.locator("article.part").first()).toContainText("How many of you lost time to roll call today?");
});

test("a talk lost while you're working on it comes back without you noticing", async ({ page }) => {
  const copy = page.waitForResponse((r) => r.url().endsWith("/backup") && r.ok());
  const id = await pasteScript(page, "Mid-way");
  await copy;
  const again = copied(page, id);
  await page.goto(`/#/talk/${id}/draft`);
  await again.catch(() => undefined);
  await wipe(page, id);
  await page.getByRole("button", { name: "Edit part 2" }).click();
  await page.getByRole("textbox", { name: "Your words for part 2" }).fill("My new words for this part.");
  await page.locator("article.part").nth(1).getByRole("button", { name: "Save" }).click();
  await expect(page.locator("article.part").nth(1)).toContainText("My new words for this part.");
  await expect(page.locator("article.part").first()).toContainText("How many of you lost time");
});

test("a talk you deleted stays deleted", async ({ page }) => {
  const copy = page.waitForResponse((r) => r.url().endsWith("/backup") && r.ok());
  await pasteScript(page, "Not wanted");
  await copy;
  await page.goto("/");
  await page.getByRole("button", { name: "Delete Not wanted" }).click();
  await page.waitForResponse((r) => r.request().method() === "DELETE");
  await page.reload();
  await expect(page.getByRole("button", { name: /^Open / }).first()).toBeVisible();
  await expect(page.getByText("Not wanted")).toHaveCount(0);
});

test("the free limit shows before it's used, and offers your own script once it is", async ({ page }) => {
  let left = 1;
  await page.route("**/api/usage", (route) => route.fulfill({ json: { drafts: { limit: 1, left }, changes: { limit: 5, left: 3 } } }));
  const id = await pasteScript(page, "Limits");
  await page.goto(`/#/talk/${id}/prepare`);
  await expect(page.getByText("Free beta: 1 AI draft a day. Rehearsing is unlimited.")).toBeVisible();
  await page.goto(`/#/talk/${id}/draft`);
  await expect(page.getByText("3 of 5 AI changes left today.")).toBeVisible();
  left = 0;
  await page.goto(`/#/talk/${id}/prepare`);
  await page.reload();
  await expect(page.getByText("You've used today's AI draft.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Draft it again" })).toBeDisabled();
  await page.getByRole("link", { name: "Paste my script" }).click();
  await expect(page.getByRole("heading", { name: "Paste my script" })).toBeVisible();
});

test("with no limits set, the app doesn't mention any", async ({ page }) => {
  const id = await pasteScript(page, "No limits");
  await page.goto(`/#/talk/${id}/prepare`);
  await expect(page.getByRole("button", { name: "Draft it again" })).toBeEnabled();
  await expect(page.getByText("Free beta")).toHaveCount(0);
});
