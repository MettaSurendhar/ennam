import { test, expect } from "@playwright/test";

test("the sample talk, Watch the demo's talk, is on Home and opens from its card", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const samples = page.locator(".talk-card", { has: page.locator(".tag", { hasText: "Sample" }) });
  await expect(samples).toHaveCount(1);
  await expect(samples.first()).toContainText("Ennam speaking coach app");

  await page.getByRole("button", { name: "Open Ennam speaking coach app overview" }).click();
  await expect(page.getByRole("heading", { name: "Ennam speaking coach app overview" })).toBeVisible();
  await expect(page.locator(".proto")).toContainText("Sample");
});
