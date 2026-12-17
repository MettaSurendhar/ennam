import { beforeEach, expect, it, vi } from "vitest";
import { getStoredTheme, resolveTheme } from "./theme";

let stored: string | null;
let dark: boolean;
beforeEach(() => {
  stored = null;
  vi.stubGlobal("localStorage", { getItem: () => stored });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: dark }) });
});

it("follows the system until a look is chosen", () => {
  expect(getStoredTheme()).toBe("system");
  dark = true;
  expect(resolveTheme(getStoredTheme())).toBe("dark");
  dark = false;
  expect(resolveTheme(getStoredTheme())).toBe("light");
  stored = "dark";
  expect(resolveTheme(getStoredTheme())).toBe("dark");
});
