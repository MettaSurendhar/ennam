import { test, expect } from "@playwright/test";

// Every screen's controls do something (the mock's layout, built for real).
test("Draft shows the talk on the thread, with its checks and flags", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/talk/demo-student-review/draft");
  await expect(page.locator(".role[data-r='Hook']")).toHaveText("Hook");
  await expect(page.locator(".role[data-r='Close']")).toHaveText("Close");
  await expect(page.locator(".prose .kt").first()).toBeVisible();
  const panel = page.getByRole("complementary", { name: "Talk check" });
  await expect(panel).toContainText("6/6");
  await expect(panel.locator(".checks li")).toHaveCount(6);
  await page.locator(".flag").first().click();
  await expect(page.getByRole("dialog", { name: "Check before presenting" })).toContainText("Check this claim");
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.getByRole("region", { name: "Change the talk" })).toContainText("This sample is read only.");
  await panel.getByRole("button", { name: /Looks good/ }).click();
  await expect(page).toHaveURL(/\/flow$/);
});

test("Flow switches to key words, opens the legend, and starts rehearsal", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/talk/demo-student-review/flow");
  await expect(page.locator(".paper .pulli").first()).toBeVisible();
  await page.getByRole("button", { name: "Key words" }).click();
  await expect(page.locator(".lines.key").first()).toBeVisible();
  await page.getByRole("button", { name: "What the marks mean" }).click();
  const legend = page.getByRole("dialog", { name: "What the marks mean" });
  await expect(legend).toContainText("How the score works");
  await expect(legend).toContainText("never your voice or your words");
  await legend.getByRole("button", { name: "Close" }).click();
  await page.getByRole("complementary", { name: "How to read the marks" }).getByRole("button", { name: /Start rehearsal/ }).click();
  await expect(page).toHaveURL(/\/rehearse$/);
  await expect(page.getByRole("button", { name: "Start rehearsal" })).toBeVisible();
});

test("Report stays locked until a run, and Export offers the formats", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/prepare");
  const steps = page.getByRole("navigation", { name: "Steps" });
  await expect(steps.getByRole("button", { name: "Report" })).toBeDisabled();
  await page.getByRole("button", { name: "Export" }).click();
  const sheet = page.getByRole("dialog", { name: "Export the talk" });
  await expect(sheet.getByRole("button", { name: /Markdown/ })).toBeVisible();
  await expect(sheet.getByRole("button", { name: /Print a cue card/ })).toBeVisible();
});

test("a sample can be duplicated, renamed, found on Home and deleted with Undo", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/prepare");
  await page.getByRole("button", { name: "Duplicate to edit" }).click();
  await expect(page.locator(".proto")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Change the talk" }).getByRole("textbox", { name: "Change the talk" })).toBeVisible();

  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Talk title" }).fill("My final review");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "My final review" })).toBeVisible();

  await page.getByRole("link", { name: "Ennam, all talks" }).click();
  const card = page.locator(".talk-card", { hasText: "My final review" });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Delete My final review" }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".talk-card", { hasText: "My final review" })).toBeVisible();
});

test("a new talk opens Prepare, and drafting without a key says so", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await expect(page.getByRole("heading", { name: "Your brief" })).toBeVisible();
  await page.getByRole("button", { name: "Type" }).click();
  await page.getByRole("textbox", { name: "Your brief" }).fill("Team update ku two minute talk venum. Namma sprint la login and payment retry finish pannom.");
  await page.getByRole("button", { name: "Save brief" }).click();
  await expect(page.locator(".bubble.you")).toContainText("Tamil or Tanglish");
  await page.getByRole("button", { name: /Draft my talk/ }).click();
  await expect(page.getByRole("alert")).toContainText("No AI key is set");
});
