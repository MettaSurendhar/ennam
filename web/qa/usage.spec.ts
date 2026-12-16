import { expect, test } from "@playwright/test";

// How much Ennam has been used: the visit it tells the server about, Home's numbers, and the developer's page.

test.afterEach(async ({ page }) => { await page.unrouteAll({ behavior: "ignoreErrors" }); });

test("a visit says how long and where roughly, and nothing else", async ({ page }) => {
  const told = page.waitForRequest((r) => r.url().endsWith("/api/visits") && r.method() === "POST");
  await page.goto("/");
  const body = (await told).postDataJSON() as Record<string, unknown>;
  expect(Object.keys(body).sort()).toEqual(["active_secs", "device", "timezone"]);
  expect(body).toMatchObject({ active_secs: 0, device: "computer" });
  expect((await (await told).response())?.status()).toBe(204);
  await expect(page.getByText("never your words", { exact: false })).toBeVisible();
});

test("Home shows its numbers only when the server gives them", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: /^Open / }).first()).toBeVisible();
  await expect(page.locator(".usage-line")).toHaveCount(0);
  await page.route("**/api/visits/totals", (route) => route.fulfill({ json: { totals: { people: 32, rehearsals: 140, practised_secs: 22_000 } } }));
  await page.reload();
  await expect(page.locator(".usage-line")).toHaveText("140 rehearsals · 6 hours practised · 32 people");
});

test("the usage log opens with the key, leaves this browser out, and downloads", async ({ page }) => {
  let counts = true;
  const visit = { user: 1, started_at: "2026-12-16 10:00:00", last_at: "2026-12-16 10:05:00", active_secs: 240, timezone: "Asia/Kolkata", device: "phone", drafts: 1, changes: 0, scripts: 0, rehearsals: 2, practised_secs: 90 };
  await page.route("**/api/visits/log", (route) => (route.request().headers()["x-usage-key"] === "right"
    ? route.fulfill({ json: { summary: { since: visit.started_at, visitors: 3, people: 2, came_back: 1, visits: 4, drafts: 1, changes: 0, scripts: 2, rehearsals: 5, practised_secs: 600, active_secs: 1200 }, visits: [visit], this_browser_counts: counts, home_shows_from: 25 } })
    : route.fulfill({ status: 403, json: { error: { code: "WRONG_KEY", message: "That isn't the usage key." } } })));
  await page.route("**/api/visits/leave-out", (route) => { counts = false; return route.fulfill({ status: 204 }); });
  await page.goto("/#/usage");
  await page.getByLabel("Usage key").fill("wrong");
  await page.getByRole("button", { name: "Open the log" }).click();
  await expect(page.getByRole("alert")).toContainText("That isn't the usage key.");
  await page.getByLabel("Usage key").fill("right");
  await page.getByRole("button", { name: "Open the log" }).click();
  await expect(page.getByRole("row", { name: /User 1 .*Asia\/Kolkata phone/ })).toBeVisible();
  await page.getByRole("button", { name: "Don't count this browser" }).click();
  await expect(page.getByText("This browser isn't counted.")).toBeVisible();
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download (CSV)" }).click();
  expect((await file).suggestedFilename()).toMatch(/^ennam-usage-\d{4}-\d\d-\d\d\.csv$/);
  // Wait for the whole file: closing the page in the middle of a download takes Edge down, and the next test with it.
  expect(await (await file).failure()).toBeNull();
});

test("without a key on the server, the usage log says so", async ({ page }) => {
  await page.goto("/#/usage");
  await page.getByLabel("Usage key").fill("anything");
  await page.getByRole("button", { name: "Open the log" }).click();
  await expect(page.getByRole("alert")).toContainText("Set USAGE_KEY on the server");
});
