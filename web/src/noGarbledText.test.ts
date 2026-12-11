import { describe, expect, it } from "vitest";

// UTF-8 read as Latin-1 turns "−" into "âˆ’" (the Round 2 teleprompter's "A−", WP1 P7).
const GARBLED = /â[\u0080-⃿]|Ã[\u0080-¿]/;

const sources = import.meta.glob<string>(["./**/*.{ts,tsx,css}", "!./**/*.test.ts", "../index.html"], {
  query: "?raw", import: "default", eager: true,
});

describe("text on screen", () => {
  it("has no garbled characters in any source file", () => {
    const files = Object.keys(sources);
    expect(files.length).toBeGreaterThan(50);
    expect(files.filter((file) => GARBLED.test(sources[file]!))).toEqual([]);
  });

  it("catches the Round 2 teleprompter's garbled minus", () => {
    expect(GARBLED.test("Aâˆ’")).toBe(true);
    expect(GARBLED.test("A− and A+ · 90 s — “quoted”")).toBe(false);
  });
});
