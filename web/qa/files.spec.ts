import { expect, test } from "@playwright/test";

// Files (the developer's manual test, 10–11 Dec): material and slides in one place; the steps thread shows the
// step it was opened from, and Back goes there.

const steps = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Steps" });

test("Files keeps the step you were on, and goes back to it", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/flow");
  await expect(steps(page).getByRole("button", { name: "Flow" })).toHaveAttribute("aria-current", "step");
  const files = page.locator('[data-tour-target="slides-tab"]');
  await expect(files).toContainText("Files");
  await files.click();

  await expect(files).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Material", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Slides", exact: true })).toBeVisible();
  await expect(steps(page).getByRole("button", { name: "Flow" })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Back to Flow" }).click();
  await expect(page).toHaveURL(/\/flow$/);

  await steps(page).getByRole("button", { name: "Draft" }).click();
  await files.click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Back to Draft" })).toBeVisible();
  await files.click();
  await expect(page).toHaveURL(/\/draft$/);
});

test("opened by link in a new tab, Files goes back to the draft", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/slides");
  await expect(page.getByRole("button", { name: "Back to Draft" })).toBeVisible();
});
