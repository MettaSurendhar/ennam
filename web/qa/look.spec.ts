import { test, expect } from "@playwright/test";
import { installFakeSpeech } from "./fakeSpeech";

// The new look (Kumkum): the logo draws itself while Ennam listens, and the steps live in the header.

test("the page is marked listening only while the stage is live", async ({ page }) => {
  await installFakeSpeech(page, ["Good morning."]);
  await page.goto("/#/talk/demo-student-review/rehearse");
  await expect(page.locator("html")).not.toHaveClass(/listening/);
  await page.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(page.locator("html")).toHaveClass(/listening/, { timeout: 8000 });
  await page.getByRole("button", { name: /Stop and score/ }).click();
  await expect(page.locator("html")).not.toHaveClass(/listening/);
});

test("the steps thread sits in the header, and More holds New talk and the look", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/draft");
  await expect(page.locator(".hdr").getByRole("navigation", { name: "Steps" })).toBeVisible();
  await expect(page.locator(".hdr").getByRole("heading", { name: "QR attendance app · final review" })).toBeVisible();
  await page.getByRole("button", { name: "More" }).click();
  await expect(page.getByRole("dialog", { name: "More" }).getByRole("button", { name: "New talk" })).toBeVisible();
  await page.getByRole("button", { name: "Light" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
