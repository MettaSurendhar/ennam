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

/**
 * A talk this browser keeps a copy of and the server doesn't have, as after the server loses its disk: a real
 * talk's copy under ids the server has never seen (deleting a talk isn't losing it: the server remembers that).
 */
async function lostTalk(page: Page, title: string): Promise<string> {
  const id = await pasteScript(page, title);
  return page.evaluate(async (talkId) => {
    const client = localStorage.getItem("ennam-client-id")!;
    const { talk } = await (await fetch(`/api/sessions/${talkId}/backup`, { headers: { "X-Client-Id": client } })).json() as { talk: unknown };
    const fresh = new Map<string, string>();
    const moved = JSON.parse(JSON.stringify(talk).replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, (old) => {
      if (!fresh.has(old)) fresh.set(old, crypto.randomUUID());
      return fresh.get(old)!;
    })) as { session: { id: string; title: string } };
    moved.session.title += " (lost)";
    const db = await new Promise<IDBDatabase>((resolve) => { const r = indexedDB.open("ennam", 1); r.onsuccess = () => resolve(r.result); });
    await new Promise<void>((resolve) => {
      const save = db.transaction("talks", "readwrite");
      save.objectStore("talks").put({ id: moved.session.id, client, talk: moved });
      save.oncomplete = () => resolve();
    });
    return moved.session.id;
  }, id);
}
test.afterEach(async ({ page }) => { await page.unrouteAll({ behavior: "ignoreErrors" }); });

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
  const copy = page.waitForResponse((r) => r.url().endsWith("/backup") && r.ok());
  await pasteScript(page, "First");
  await copy;
  const id = await lostTalk(page, "Kept safe");
  await page.goto("/");
  await page.reload();
  await expect(page.getByText("Your saved talks are back.")).toBeVisible();
  await page.getByRole("button", { name: "Open Kept safe (lost)" }).click();
  await page.goto(`/#/talk/${id}/draft`);
  await expect(page.locator("article.part").first()).toContainText("How many of you lost time to roll call today?");
});

test("a lost talk comes back when its own page asks for it, and works on", async ({ page }) => {
  const copy = page.waitForResponse((r) => r.url().endsWith("/backup") && r.ok());
  await pasteScript(page, "First");
  await copy;
  const id = await lostTalk(page, "Mid-way");
  await page.goto(`/#/talk/${id}/draft`);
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
