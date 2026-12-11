import { test, expect } from "@playwright/test";

// Home (12 Dec): one line to remember, the story card, the mic that turns into Ennam's mark, and Type instead.

test("Home says Speak. Shape. Rehearse., and the story card steps through them", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Speak. Shape. Rehearse.");
  const steps = page.getByRole("list", { name: "How Ennam works" });
  await steps.getByRole("button", { name: /Shape/ }).click();
  await expect(page.locator(".story-stage")).toContainText("Ennam writes");
  await steps.getByRole("button", { name: /Rehearse/ }).click();
  await expect(page.locator(".story-stage")).toContainText("Ennam listens");
  await expect(page.locator(".story-score")).toHaveText("83");
});

test("Type instead opens a new talk ready to type the brief", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Type instead" }).click();
  await expect(page).toHaveURL(/\/prepare\?type=1$/);
  await expect(page.getByRole("textbox", { name: "Your brief" })).toBeFocused();
});

test("the big mic is a plain mic on hover, and its name stays", async ({ page }) => {
  await page.goto("/");
  const mic = page.getByRole("button", { name: "Tap and tell Ennam about your next talk" });
  await mic.hover();
  const name = await page.locator(".morph .m-mic rect").evaluate((el) => getComputedStyle(el).animationName);
  expect(name).toBe("none");
});
