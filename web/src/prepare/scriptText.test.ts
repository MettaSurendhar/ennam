import { describe, expect, it } from "vitest";
import { scriptNote } from "./scriptText";

describe("the script's length", () => {
  it("says how long it takes, and when it can't be rehearsed yet", () => {
    expect(scriptNote("  ")).toMatchObject({ words: 0, ok: false });
    expect(scriptNote("Good morning everyone")).toEqual({ words: 3, ok: false, text: "3 of at least 20 words." });
    expect(scriptNote("word ".repeat(260))).toEqual({ words: 260, ok: true, text: "260 words, about 2:00 to say." });
    expect(scriptNote("word ".repeat(701)).ok).toBe(false);
  });
});
