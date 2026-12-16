import { expect, test } from "@playwright/test";

// The always-on front page (docs/ARCHITECTURE.md §10): the same app built with VITE_API_BASE and served apart from
// its server, which may be asleep. Build it first: npm run build:front. The server's address in that build,
// http://localhost:3399, is played here: it never answers until it's awake, then it's the real server.
const API = "http://localhost:3399";
const FRONT = "http://localhost:3398"; // localhost: the mic and random keys need a secure address
const DIST = "dist-front";

test.beforeEach(async ({ page, request, baseURL }) => {
  await page.route(`${FRONT}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    await route.fulfill({ path: `${DIST}${path === "/" ? "/index.html" : path}` });
  });
  let awake = false;
  await page.exposeFunction("wakeTheServer", () => { awake = true; });
  const cors = { "Access-Control-Allow-Origin": FRONT, "Access-Control-Allow-Headers": "Content-Type, X-Client-Id", "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE" };
  await page.route(`${API}/**`, async (route) => {
    while (!awake) { await new Promise((resolve) => setTimeout(resolve, 200)); if (page.isClosed()) return; }
    const ask = route.request();
    if (ask.method() === "OPTIONS") { await route.fulfill({ status: 204, headers: cors }); return; }
    const answer = await request.fetch(`${baseURL ?? ""}${ask.url().slice(API.length)}`, {
      method: ask.method(), headers: { "X-Client-Id": ask.headers()["x-client-id"] ?? "", "Content-Type": "application/json" }, data: ask.postData() ?? undefined,
    });
    await route.fulfill({ status: answer.status(), headers: { ...cors, "Content-Type": "application/json" }, body: await answer.body() });
  });
});

test.afterEach(async ({ page }) => { await page.unrouteAll({ behavior: "ignoreErrors" }); });

test("Watch the demo plays to the report while the server sleeps", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${FRONT}/`);
  await page.getByRole("button", { name: "Watch the demo" }).click();
  await expect(page.locator("article.part").first()).toContainText("Vanakkam judges", { timeout: 90_000 });
  await expect(page).toHaveURL(/\/rehearse$/, { timeout: 120_000 });
  await expect(page).toHaveURL(/\/report$/, { timeout: 90_000 });
  await expect(page.getByText(/Missed: “It listens to every rehearsal”/)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".demo-bar")).toHaveCount(0, { timeout: 90_000 });
  await expect(page.getByRole("heading", { name: /Speak\. Shape\. Rehearse\./ })).toBeVisible();
});

test("the page says the server is waking up, then works with it", async ({ page }) => {
  await page.goto(`${FRONT}/`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Speak. Shape. Rehearse.");
  await expect(page.getByText("Ennam's server is waking up.", { exact: false }).first()).toBeVisible({ timeout: 8000 });
  await page.getByRole("button", { name: "Type instead" }).click();
  await expect(page).not.toHaveURL(/talk/);
  // Paste a script while it wakes.
  await page.getByRole("button", { name: "Paste my script" }).click();
  await page.getByRole("textbox", { name: "Your script, in English" }).fill("Good morning, everyone. Our app marks attendance with a QR code. We tested it with 60 students. Thank you for listening to me today.");
  await page.evaluate(() => (window as unknown as { wakeTheServer: () => void }).wakeTheServer());
  await expect(page.locator(".waking")).toHaveCount(0, { timeout: 10_000 });
  await page.getByRole("button", { name: "Rehearse it" }).click();
  await expect(page).toHaveURL(/\/rehearse$/);
  await expect(page.getByRole("button", { name: "Start rehearsal" })).toBeVisible();
});
