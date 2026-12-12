import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installFakeSpeech } from "./fakeSpeech";

const widths = [320, 360, 390, 768, 1024, 1440];
const themes = ["light", "dark"] as const;
const steps = (page: Page) => page.getByRole("navigation", { name: "Steps" });

async function noOverflow(page: Page): Promise<void> {
  const o = await page.evaluate(() => ({ body: document.body.scrollWidth, root: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
  expect(o.body).toBeLessThanOrEqual(o.viewport + 1);
  expect(o.root).toBeLessThanOrEqual(o.viewport + 1);
}

test.describe("responsive UI", () => {
  for (const theme of themes) {
    for (const width of widths) {
      test(`${theme} theme at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: width <= 768 ? 800 : 900 });
        await page.addInitScript((selected) => localStorage.setItem("ennam-theme", selected), theme);
        await page.goto("/");
        await page.waitForLoadState("networkidle");
        await expect(page.locator(".hdr .logo")).toBeVisible();
        await expect(page.getByRole("heading", { name: /Speak\. Shape\. Rehearse\./ })).toBeVisible();
        await noOverflow(page);

        const screenDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../qa/screens");
        fs.mkdirSync(screenDir, { recursive: true });
        await page.screenshot({ path: `${screenDir}/home-${theme}-${width}.png`, fullPage: true });

        await page.getByRole("button", { name: "Open QR attendance app · final review" }).click();
        await expect(page.getByRole("heading", { name: "QR attendance app · final review" })).toBeVisible();
        for (const step of ["Prepare", "Draft", "Flow", "Rehearse"]) {
          await steps(page).getByRole("button", { name: step }).click();
          await expect(steps(page).getByRole("button", { name: step })).toHaveAttribute("aria-current", "step");
          await page.waitForTimeout(150);
          await noOverflow(page);
          await page.screenshot({ path: `${screenDir}/${step.toLowerCase()}-${theme}-${width}.png`, fullPage: true });
        }
      });
    }
  }
});

test("keyboard opens the sample talk", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open QR attendance app · final review" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "QR attendance app · final review" })).toBeVisible();
  await expect(page.getByText("This sample is read only. Duplicate it to change the brief.")).toBeVisible();
});

test("the logo goes back to all talks, and the look in More switches theme", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto("/#/talk/demo-student-review/draft");
  await expect(page.locator(".hdr-crumb")).toContainText("QR attendance app");
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("button", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Ennam, all talks" }).click();
  await expect(page.getByRole("heading", { name: "Your talks" })).toBeVisible();
});

test("guided demo tour spotlights controls and advances when they are clicked", async ({ page }) => {
  await installFakeSpeech(page, []);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("button", { name: /Take a quick tour/ }).click();

  const tour = page.getByRole("region", { name: "Guided demo tour" });
  await expect(tour).toContainText("Step 1 of 5");
  const start = page.locator('[data-tour-target="record-talk"]');
  await expect(page.locator(".tour-spot")).toBeVisible();
  const aligned = await start.evaluate((target) => {
    const t = target.getBoundingClientRect();
    const s = document.querySelector(".tour-spot")?.getBoundingClientRect();
    return Boolean(s && Math.abs(t.left - 4 - s.left) < 1 && Math.abs(t.top - 4 - s.top) < 1 && Math.abs(t.width + 8 - s.width) < 1);
  });
  expect(aligned).toBe(true);

  await start.click();
  await expect(tour).toContainText("Step 2 of 5");
  await expect(page.getByRole("heading", { name: "Getting started with Wispr Flow" })).toBeVisible();
  await page.locator('[data-tour-target="draft-step"]').click();
  await expect(steps(page).getByRole("button", { name: "Draft" })).toHaveAttribute("aria-current", "step");
  await expect(tour).toContainText("Step 3 of 5");
  await page.locator('[data-tour-target="slides-tab"]').click();
  await expect(page.locator('[data-tour-target="slides-tab"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-tour-target="rehearse-tab"]').click();
  await expect(tour).toContainText("Step 5 of 5");
  await page.locator('[data-tour-target="rehearse-play"]').click();
  await expect(tour).toHaveCount(0);
  await expect(page.locator(".countdown")).toBeVisible();
});

test("guided demo tour supports Next, Back and Skip", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("button", { name: /Take a quick tour/ }).click();
  const tour = page.getByRole("region", { name: "Guided demo tour" });
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(steps(page).getByRole("button", { name: "Prepare" })).toHaveAttribute("aria-current", "step");
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(steps(page).getByRole("button", { name: "Draft" })).toHaveAttribute("aria-current", "step");
  await tour.getByRole("button", { name: "Back" }).click();
  await expect(steps(page).getByRole("button", { name: "Prepare" })).toHaveAttribute("aria-current", "step");
  await tour.getByRole("button", { name: "Skip tour" }).click();
  await expect(tour).toHaveCount(0);
});

test("200 percent zoom keeps the document within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await page.goto("/");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
  await page.waitForTimeout(200);
  const o = await page.evaluate(() => ({ body: document.body.scrollWidth, root: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
  expect(o.body).toBeLessThanOrEqual(o.viewport + 2);
  expect(o.root).toBeLessThanOrEqual(o.viewport + 2);
});
