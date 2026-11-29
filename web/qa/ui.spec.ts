import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const widths = [320, 360, 390, 768, 1024, 1440];
const themes = ["light", "dark"] as const;

test.describe("responsive UI", () => {
  for (const theme of themes) {
    for (const width of widths) {
      test(`${theme} theme at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: width <= 768 ? 800 : 900 });
        await page.addInitScript((selectedTheme) => {
          localStorage.setItem("ennam-theme", selectedTheme);
        }, theme);
        await page.goto("/");
        await page.waitForLoadState("networkidle");
        const logoSources = await page.locator("img.brand-logo-name").evaluateAll((logos) =>
          logos.map((logo) => logo.getAttribute("src")),
        );
        expect(logoSources.length).toBeGreaterThan(0);
        expect(logoSources.every((src) => src === `/logo/ennam-logo-name-${theme}.png`)).toBe(true);
        await expect(page.getByRole("button", { name: /Switch to .* theme/ })).toHaveCount(0);
        await expect(page.getByRole("button", { name: /^Theme: .*\. Change theme$/ })).toHaveCount(1);

        const overflow = await page.evaluate(() => ({
          body: document.body.scrollWidth,
          root: document.documentElement.scrollWidth,
          viewport: document.documentElement.clientWidth,
        }));
        expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1);
        expect(overflow.root).toBeLessThanOrEqual(overflow.viewport + 1);

        const testDir = path.dirname(fileURLToPath(import.meta.url));
        const screenDir = path.resolve(testDir, "../../qa/screens");
        fs.mkdirSync(screenDir, { recursive: true });
        await page.screenshot({ path: `${screenDir}/home-${theme}-${width}.png`, fullPage: true });

        const demoButton = page.getByRole("button", { name: "Open the demo talk" });
        if (await demoButton.isVisible()) {
          await demoButton.click();
          await page.waitForTimeout(300);
          await expect(page.getByRole("button", { name: /Switch to .* theme/ })).toHaveCount(0);
          for (const tab of ["Chat", "Flow", "Slides", "Rehearse"]) {
            const tabButton = width <= 768
              ? page.getByRole("navigation", { name: "Session sections" }).getByRole("button", { name: tab })
              : page.getByRole("navigation", { name: "Session sections" }).getByRole("button", { name: tab });
            await tabButton.click();
            await page.waitForTimeout(150);
            const tabOverflow = await page.evaluate(() => ({
              body: document.body.scrollWidth,
              root: document.documentElement.scrollWidth,
              viewport: document.documentElement.clientWidth,
            }));
            expect(tabOverflow.body).toBeLessThanOrEqual(tabOverflow.viewport + 1);
            expect(tabOverflow.root).toBeLessThanOrEqual(tabOverflow.viewport + 1);
            await page.screenshot({ path: `${screenDir}/${tab.toLowerCase()}-${theme}-${width}.png`, fullPage: true });
          }
        }
      });

    }
  }
});

test("keyboard opens the demo talk", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const demoButton = page.getByRole("button", { name: "Open the demo talk" });
  await demoButton.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Demo, read only", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rehearse" }).last()).toBeVisible();
});

test("collapsed sidebar shows the compact theme logo", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.addInitScript(() => {
    localStorage.setItem("ennam-theme", "dark");
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const sidebar = page.getByRole("complementary");
  await sidebar.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(sidebar.locator(".brand-logo-mark")).toBeVisible();
  await expect(sidebar.locator(".brand-logo-mark"))
    .toHaveAttribute("src", "/logo/ennam-logo-dark.png");
  await expect(sidebar.locator(".brand-logo-name")).toBeHidden();
});

test("guided demo tour spotlights controls and advances when they are clicked", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Take a quick tour" }).click();

  const tour = page.getByRole("region", { name: "Guided demo tour" });
  const currentTab = page.locator(".bottom-nav button[aria-current='page']");
  await expect(tour).toContainText("Step 1 of 5");
  await expect(tour).toContainText("Start with a recording");
  const recordButton = page.locator('[data-tour-target="record-talk"]');
  await expect(recordButton).toBeVisible();
  await expect(page.locator(".tour-spotlight")).toBeVisible();
  const isSpotlightAligned = await recordButton.evaluate((target) => {
    const targetBounds = target.getBoundingClientRect();
    const spotlightBounds = document.querySelector(".tour-spotlight")?.getBoundingClientRect();
    return Boolean(spotlightBounds
      && Math.abs(targetBounds.left - spotlightBounds.left) < 1
      && Math.abs(targetBounds.top - spotlightBounds.top) < 1
      && Math.abs(targetBounds.width - spotlightBounds.width) < 1
      && Math.abs(targetBounds.height - spotlightBounds.height) < 1);
  });
  expect(isSpotlightAligned).toBe(true);

  await recordButton.click();
  await expect(page.getByText("Demo, read only", { exact: true })).toBeVisible();
  const openFlow = page.locator('[data-tour-target="open-flow"]');
  await expect(openFlow).toBeVisible();
  await openFlow.click();
  await expect(currentTab).toHaveText("Flow");
  await expect(tour).toContainText("Step 3 of 5");

  await page.locator('[data-tour-target="slides-tab"]:visible').click();
  await expect(currentTab).toHaveText("Slides");
  await page.locator('[data-tour-target="rehearse-tab"]:visible').click();
  await expect(currentTab).toHaveText("Rehearse");
  await expect(tour).toContainText("Step 5 of 5");
  await page.locator('[data-tour-target="rehearse-play"]').click();
  await expect(tour).toHaveCount(0);
  await expect(page.locator(".countdown-overlay")).toBeVisible();
});

test("guided demo tour supports Next, Back and Skip", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Take a quick tour" }).click();

  const tour = page.getByRole("region", { name: "Guided demo tour" });
  const currentTab = page.locator(".bottom-nav button[aria-current='page']");
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Demo, read only", { exact: true })).toBeVisible();
  await expect(currentTab).toHaveText("Chat");
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(currentTab).toHaveText("Flow");
  await tour.getByRole("button", { name: "Back" }).click();
  await expect(currentTab).toHaveText("Chat");
  await tour.getByRole("button", { name: "Skip tour" }).click();
  await expect(tour).toHaveCount(0);
});

test("guided demo tour can be skipped", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Take a quick tour" }).click();

  const tour = page.getByRole("region", { name: "Guided demo tour" });
  await tour.getByRole("button", { name: "Skip tour" }).click();
  await expect(tour).toHaveCount(0);
});

test("200 percent zoom keeps document within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await page.goto("/");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
  await page.waitForTimeout(200);
  const overflow = await page.evaluate(() => ({
    body: document.body.scrollWidth,
    root: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 2);
  expect(overflow.root).toBeLessThanOrEqual(overflow.viewport + 2);
});
