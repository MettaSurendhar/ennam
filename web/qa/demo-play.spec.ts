import { test, expect } from "@playwright/test";

// "Watch the demo": the whole journey plays by itself on the real screens, with no keys and no mic.
test("Watch the demo plays from the brief to the report", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Watch the demo" }).click();
  const caption = page.locator(".demo-cap");
  await expect(caption).toContainText("Tell Ennam about your talk");
  await expect(page.locator(".bubble.you")).toContainText("Hackathon judges munnadi", { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "What Ennam understood" })).toBeVisible({ timeout: 60_000 });
  await expect(page).toHaveURL(/\/draft$/, { timeout: 60_000 });
  await expect(page.locator("article.part").first()).toContainText("Vanakkam judges", { timeout: 60_000 });
  await expect(page.locator("article.part").nth(4)).toContainText("try the Ennam app for your own next talk", { timeout: 60_000 });
  await expect(page).toHaveURL(/\/flow$/, { timeout: 60_000 });
  await expect(page).toHaveURL(/\/rehearse$/, { timeout: 60_000 });
  await expect(page).toHaveURL(/\/report$/, { timeout: 90_000 });
  await expect(page.getByText("From a careful pass on your run's recording")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Missed: “It listens to every rehearsal”/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Play yours/ }).first()).toBeVisible();
  // It ends on Home, and the demo's talk isn't one of yours: Home lists only the sample of it.
  await expect(page.locator(".demo-bar")).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: /Speak\. Shape\. Rehearse\./ })).toBeVisible();
  await expect(page.locator(".talk-card", { hasText: /Ennam/, hasNot: page.locator(".tag", { hasText: "Sample" }) })).toHaveCount(0);
});

test("Stop the demo leaves the talk where it is", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Watch the demo" }).click();
  await expect(page.locator(".demo-cap")).toContainText("Tell Ennam about your talk");
  await page.keyboard.press("Escape");
  await expect(page.locator(".demo-bar")).toHaveCount(0);
  await expect(page).toHaveURL(/\/prepare$/);
});
