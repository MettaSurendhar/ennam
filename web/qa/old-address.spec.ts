import { expect, test, type Page } from "@playwright/test";

// The server's own address passes people on to the always-on front page (FRONT_PAGE), with their talks.
// Both addresses are played here: the normal build at OLD, and the front build (npm run build:front) at FRONT.
const OLD = "http://localhost:3399";
const FRONT = "http://localhost:3398";

async function play(page: Page, server: string): Promise<void> {
  await page.route(`${FRONT}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    await route.fulfill({ path: `dist-front${path === "/" ? "/index.html" : path}` });
  });
  const cors = { "Access-Control-Allow-Origin": FRONT, "Access-Control-Allow-Headers": "Content-Type, X-Client-Id", "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE" };
  await page.route(`${OLD}/**`, async (route) => {
    const ask = route.request();
    if (ask.method() === "OPTIONS") { await route.fulfill({ status: 204, headers: cors }); return; }
    const path = ask.url().slice(OLD.length);
    const answer = await page.request.fetch(`${server}${path}`, {
      method: ask.method(), headers: { "X-Client-Id": ask.headers()["x-client-id"] ?? "", ...(path.startsWith("/api") ? { "Content-Type": "application/json" } : {}) }, data: ask.postData() ?? undefined,
    });
    const body = path === "/api/health" ? JSON.stringify({ ...(await answer.json() as object), front_page: FRONT }) : await answer.body();
    // The page's own headers count here: the server asks for no referrer.
    await route.fulfill({ status: answer.status(), headers: { ...cors, "Content-Type": answer.headers()["content-type"] ?? "", "Referrer-Policy": "no-referrer" }, body });
  });
}

/** A browser that made a talk at the old address. */
async function withTalk(page: Page, server: string, key: string, title: string): Promise<void> {
  const made = await page.request.post(`${server}/api/sessions`, { headers: { "X-Client-Id": key }, data: { title } });
  expect(made.ok()).toBe(true);
  await page.addInitScript(([old, k]) => { if (location.origin === old) localStorage.setItem("ennam-client-id", k!); }, [OLD, key]);
}

test.afterEach(async ({ page }) => { await page.unrouteAll({ behavior: "ignoreErrors" }); });

test("a new visitor lands on the front page, in the same place", async ({ page, baseURL }) => {
  await play(page, baseURL ?? "");
  await page.goto(`${OLD}/#/script`);
  await expect(page).toHaveURL(`${FRONT}/#/script`);
  await expect(page.getByRole("textbox", { name: "Your script, in English" })).toBeVisible();
});

test("talks made at the old address come along", async ({ page, baseURL }) => {
  await play(page, baseURL ?? "");
  const key = crypto.randomUUID();
  await withTalk(page, baseURL ?? "", key, "My moved talk");
  await page.goto(`${OLD}/`);
  await expect(page).toHaveURL(`${FRONT}/#/`);
  await expect(page.getByText("My moved talk")).toBeVisible();
  // And again, without a question.
  await page.goto(`${OLD}/`);
  await expect(page).toHaveURL(`${FRONT}/#/`);
  await expect(page.getByText("My moved talk")).toBeVisible();
});

test("it asks first when the front page already has its own", async ({ page, baseURL }) => {
  await play(page, baseURL ?? "");
  await page.goto(`${FRONT}/`);
  await expect(page.getByText("Sample talk").first()).toBeVisible();
  await withTalk(page, baseURL ?? "", crypto.randomUUID(), "My older talk");
  await page.goto(`${OLD}/`);
  await expect(page.getByRole("heading", { name: "Your talks from Ennam's old address" })).toBeVisible();
  await page.getByRole("button", { name: "Yes, use them here" }).click();
  await expect(page.getByText("My older talk")).toBeVisible();
});

test("a made-up link can't switch a new visitor's key", async ({ page, baseURL }) => {
  await play(page, baseURL ?? "");
  const key = crypto.randomUUID();
  await page.goto(`${FRONT}/#/moved/${key}/`);
  await expect(page.getByRole("heading", { name: "Your talks from another device" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("ennam-client-id"))).not.toBe(key);
});
