import { expect, test } from "@playwright/test";

// Opened from inside LinkedIn on a phone: Ennam says to open it in a real browser, and hands over the link.

const LINKEDIN = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]";

test("inside LinkedIn's browser, Ennam says how to open it in Chrome or Safari, and copies the link", async ({ browser }) => {
  const context = await browser.newContext({ userAgent: LINKEDIN, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  await page.goto("/#/");
  const popup = page.locator(".toast", { hasText: "To speak and rehearse, open Ennam in Chrome or Safari: tap ⋯" });
  await expect(popup).toBeVisible();
  await expect(popup.getByRole("button", { name: "Copy link" })).toBeVisible();
  await expect(popup).toHaveCount(0, { timeout: 7000 });
  const note = page.getByRole("note", { name: "Open Ennam in your browser" });
  await expect(note).toContainText("To speak and rehearse, open Ennam in Chrome or Safari.");
  await expect(note).toContainText("LinkedIn's browser often can't use the microphone.");
  await note.getByRole("button", { name: "Copy link" }).click();
  await expect(note.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/$/);

  await note.getByRole("button", { name: "Not now" }).click();
  await expect(note).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("note", { name: "Open Ennam in your browser" })).toHaveCount(0);
  await expect(page.locator(".toast", { hasText: "open Ennam in Chrome or Safari" })).toHaveCount(0);
  await context.close();
});

test("with talks of its own, the copied link brings them along", async ({ browser }) => {
  const context = await browser.newContext({ userAgent: LINKEDIN, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  await page.goto("/#/talk/demo-ennam-pitch/draft");
  await page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Duplicate to edit" }).click();
  await expect(page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Type", exact: true })).toBeVisible();
  await page.goto("/#/");
  const note = page.getByRole("note", { name: "Open Ennam in your browser" });
  await expect(note).toContainText("Your talks come with it.");
  await note.getByRole("button", { name: "Copy link" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/#\/link\/[A-Za-z0-9-]{8,64}$/);
  await context.close();
});

test("a real browser sees no such note", async ({ page }) => {
  await page.goto("/#/");
  await expect(page.getByRole("heading", { name: /Speak\./ })).toBeVisible();
  await expect(page.getByRole("note", { name: "Open Ennam in your browser" })).toHaveCount(0);
  await expect(page.locator(".toast", { hasText: "open Ennam in Chrome or Safari" })).toHaveCount(0);
});
