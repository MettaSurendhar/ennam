import { expect, test } from "@playwright/test";

test("the recorder finds the brief's language, and a speaker can still pick one", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await page.getByRole("button", { name: "More" }).click();
  const summary = page.locator(".langs summary");
  await expect(summary).toHaveText("Language: Ennam finds it");
  const choices = page.getByRole("group", { name: "You'll speak in" });
  await expect(choices).toBeHidden();

  await summary.click();
  await expect(choices.getByRole("button", { name: "Find it for me" })).toHaveAttribute("aria-pressed", "true");
  await choices.getByRole("button", { name: "English" }).click();
  await expect(choices.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");
  await expect(summary).toHaveText("Language: English");
});
