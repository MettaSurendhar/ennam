import { expect, test } from "@playwright/test";

// Files (the developer's manual test, 10 Dec): material and slides in one place, and a way back.

test("Files shows the material and slides, and goes back to the step it came from", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/draft");
  const files = page.locator('[data-tour-target="slides-tab"]');
  await expect(files).toContainText("Files");
  await files.click();

  await expect(page.getByRole("heading", { name: "Material", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Slides", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Back to Draft" }).click();
  await expect(page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Draft" })).toHaveAttribute("aria-current", "step");

  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Flow" }).click();
  await files.click();
  await expect(files).toHaveAttribute("aria-pressed", "true");
  await files.click();
  await expect(page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Flow" })).toHaveAttribute("aria-current", "step");
});

test("opened by link, Files goes back to the draft", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/slides");
  await expect(page.getByRole("button", { name: "Back to Draft" })).toBeVisible();
});
