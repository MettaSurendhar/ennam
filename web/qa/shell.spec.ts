import { test, expect } from "@playwright/test";

// K0b: every step and header button in the mock's layout does something.
test("each step, Slides and Export open something on a sample talk", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /Open the demo talk/ }).click();

  const steps = page.getByRole("navigation", { name: "Talk steps" });
  await expect(steps.getByRole("button", { name: "Prepare" })).toHaveAttribute("aria-current", "step");
  await expect(page.getByRole("heading", { name: "Your brief" })).toBeVisible();
  await expect(page.locator(".you-said")).toContainText("Tamil or Tanglish");

  await steps.getByRole("button", { name: "Draft" }).click();
  await expect(page.getByRole("heading", { name: "Draft", exact: true })).toBeVisible();
  await expect(page.locator(".role-hook")).toHaveText("hook");
  await expect(page.locator(".role-close")).toHaveText("close");
  await expect(page.getByRole("complementary", { name: "Talk check" })).toContainText("Node.js");
  await expect(page.locator(".flag-callout").first()).toContainText("Check before presenting");

  await page.getByRole("button", { name: "Slides" }).click();
  await expect(page.getByRole("button", { name: "Slides" })).toHaveAttribute("aria-pressed", "true");

  await steps.getByRole("button", { name: "Rehearse" }).click();
  await expect(page.locator('[data-tour-target="rehearse-play"]')).toBeVisible();

  await expect(steps.getByRole("button", { name: "Flow" })).toBeDisabled();
  await expect(steps.getByRole("button", { name: "Report" })).toBeDisabled();

  await page.getByRole("button", { name: "Export" }).click();
  await expect(page.getByRole("menuitem", { name: "Markdown" })).toBeVisible();
});

test("'Looks good. Practise it' goes to Rehearse, and a question opens its sheet", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /Open the demo talk/ }).click();
  await page.getByRole("navigation", { name: "Talk steps" }).getByRole("button", { name: "Draft" }).click();

  await page.locator(".confirm-list .text-button").first().click();
  await expect(page.getByRole("dialog", { name: "Check question" })).toBeVisible();
  await page.getByRole("button", { name: "Got it" }).click();

  await page.getByRole("button", { name: /Looks good/ }).click();
  await expect(page.getByRole("navigation", { name: "Talk steps" }).getByRole("button", { name: "Rehearse" })).toHaveAttribute("aria-current", "step");
});

test("a sample can be duplicated, then renamed and found on Home", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /Open the demo talk/ }).click();
  await page.getByRole("button", { name: "Duplicate to edit" }).click();
  await expect(page.locator(".sample-pill")).toHaveCount(0);

  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Talk title" }).fill("My final review");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "My final review" })).toBeVisible();

  await page.getByRole("button", { name: "Ennam: all talks" }).click();
  await expect(page.locator(".talk-card", { hasText: "My final review" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete My final review" })).toBeVisible();
});
