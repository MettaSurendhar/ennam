import { test, expect, type Page } from "@playwright/test";

// DESIGN.md §2: green is gone, even for "success". This walks every rendered element's
// colours (text, background, borders, outlines, SVG fill and stroke, shadows, gradients)
// and fails on any clearly green hue.
async function findGreen(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const props = [
      "color", "background-color", "background-image", "border-top-color", "border-right-color",
      "border-bottom-color", "border-left-color", "outline-color", "text-decoration-color",
      "fill", "stroke", "box-shadow", "caret-color",
    ];
    const isGreen = (r: number, g: number, b: number, a: number): boolean => {
      if (a < 0.08) return false;
      const max = Math.max(r, g, b) / 255;
      const min = Math.min(r, g, b) / 255;
      const light = (max + min) / 2;
      const delta = max - min;
      if (delta === 0) return false;
      const sat = delta / (1 - Math.abs(2 * light - 1));
      if (sat < 0.25 || light < 0.08 || light > 0.95) return false;
      const rn = r / 255, gn = g / 255, bn = b / 255;
      let hue = max === rn ? ((gn - bn) / delta) % 6 : max === gn ? (bn - rn) / delta + 2 : (rn - gn) / delta + 4;
      hue = (hue * 60 + 360) % 360;
      return hue >= 75 && hue <= 165;
    };
    const found: string[] = [];
    for (const el of Array.from(document.querySelectorAll("*"))) {
      const box = el.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      for (const prop of props) {
        const value = style.getPropertyValue(prop);
        for (const m of value.matchAll(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\)/g)) {
          const alpha = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
          if (isGreen(Number(m[1]), Number(m[2]), Number(m[3]), alpha)) {
            const name = `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? `.${el.className.trim().split(/\s+/).join(".")}` : ""}`;
            found.push(`${name} ${prop}: ${m[0]}`);
          }
        }
      }
    }
    return [...new Set(found)];
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const width of [390, 1440]) {
    test(`no green in the ${theme} theme at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((selected) => localStorage.setItem("ennam-theme", selected), theme);
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      expect(await findGreen(page), "home").toEqual([]);

      await page.getByRole("button", { name: "Open Ennam speaking coach app overview" }).click();
      await expect(page.getByRole("heading", { name: "Ennam speaking coach app overview" })).toBeVisible();
      for (const step of ["Prepare", "Draft", "Slides", "Flow", "Rehearse"]) {
        await (step === "Slides"
          ? page.locator('[data-tour-target="slides-tab"]')
          : page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: step })).click();
        await page.waitForTimeout(200);
        expect(await findGreen(page), step).toEqual([]);
      }
    });
  }
}
