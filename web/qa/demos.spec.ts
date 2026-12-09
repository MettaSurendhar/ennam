import { test, expect } from "@playwright/test";

test("the student demo is first on Home and opens from 'Open the demo talk'", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const demoLinks = page.getByRole("complementary").locator(".session-link", { has: page.locator(".demo-badge") });
  await expect(demoLinks).toHaveCount(2);
  await expect(demoLinks.first()).toContainText("QR attendance app");

  await page.getByRole("button", { name: "Open the demo talk" }).click();
  await expect(page.getByRole("heading", { name: "QR attendance app · final review" })).toBeVisible();
  await expect(page.getByText("Demo, read only", { exact: true })).toBeVisible();
});
