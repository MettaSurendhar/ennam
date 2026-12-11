import { test, expect } from "@playwright/test";

test("the student demo is first on Home and opens from its card", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const samples = page.locator(".talk-card", { has: page.locator(".tag", { hasText: "Sample" }) });
  await expect(samples).toHaveCount(2);
  await expect(samples.first()).toContainText("QR attendance app");

  await page.getByRole("button", { name: "Open QR attendance app · final review" }).click();
  await expect(page.getByRole("heading", { name: "QR attendance app · final review" })).toBeVisible();
  await expect(page.locator(".proto")).toContainText("Sample");
});
