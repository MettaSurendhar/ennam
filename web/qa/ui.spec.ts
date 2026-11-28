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
