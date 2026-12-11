import { expect, test } from "@playwright/test";

test("a Hinglish brief is labelled Hindi or Hinglish, and the recorder offers Hindi", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await page.getByRole("button", { name: "More" }).click();
  await page.locator(".langs summary").click();
  const choices = page.getByRole("group", { name: "You'll speak in" });
  await choices.getByRole("button", { name: "Hindi or Hinglish" }).click();
  await expect(page.locator(".langs summary")).toHaveText("Language: Hindi or Hinglish");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Type" }).click();
  await page.getByRole("textbox", { name: "Your brief" }).fill("Mujhe manager ke saamne do minute ka update dena hai. Is sprint mein humne login aur payment retry finish kiya hai.");
  await page.getByRole("button", { name: "Save brief" }).click();
  await expect(page.locator(".bubble.you")).toContainText("Hindi or Hinglish");
});
