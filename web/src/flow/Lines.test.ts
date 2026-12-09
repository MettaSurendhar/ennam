import { describe, expect, it } from "vitest";
import { toLines } from "./Lines";

describe("toLines", () => {
  it("starts a new line at each pause and marks full pauses", () => {
    const lines = toLines("Good morning. // Every class starts with *five minutes* of roll call, / and some students answer.");
    expect(lines.map((l) => l.words.map((w) => w.word).join(" "))).toEqual([
      "Good morning.",
      "Every class starts with five minutes of roll call,",
      "and some students answer.",
    ]);
    expect(lines.map((l) => l.full)).toEqual([true, false, false]);
    expect(lines[1]!.words.filter((w) => w.stress).map((w) => w.word)).toEqual(["five", "minutes"]);
  });

  it("keeps slow words, and a pause at the very start adds no empty line", () => {
    const lines = toLines("// and at the end, ~the register is still wrong~.");
    expect(lines).toHaveLength(1);
    expect(lines[0]!.words.filter((w) => w.slow).map((w) => w.word)).toEqual(["the", "register", "is", "still", "wrong."]);
  });
});
