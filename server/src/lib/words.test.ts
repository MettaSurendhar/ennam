import { describe, expect, it } from "vitest";
import { findSeq, heardTokens, normWord, numberWordsToDigits } from "./words.js";

// The same cases as web/src/rehearse/normalize.test.ts (reference self-tests 1–2), so the copies stay in step.
describe("server word functions", () => {
  it("normalises numbers, symbols, dots, hyphens and apostrophes", () => {
    expect(normWord("Node.js")).toBe("nodejs");
    expect(normWord("student's")).toBe("students");
    expect(normWord("Sixty")).toBe("60");
    expect(normWord("sixty-five")).toBe("65");
    expect(normWord("geo-fencing")).toBe("geofencing");
    expect(heardTokens("sixty five students, 91% done")).toEqual(["65", "students", "91", "percent", "done"]);
  });

  it("turns spoken numbers into digits, and keeps runs that are not one number apart", () => {
    expect(heardTokens("four hundred twelve crore")).toEqual(["412", "crore"]);
    expect(heardTokens("four hundred and twelve")).toEqual(["412"]);
    expect(heardTokens("two thousand five hundred students")).toEqual(["2500", "students"]);
    expect(heardTokens("twenty twenty six")).toEqual(["20", "26"]);
    expect(numberWordsToDigits(["one", "and", "a", "half"])).toEqual(["1", "and", "a", "half"]);
  });

  it("finds a sequence of words", () => {
    expect(findSeq(["a", "b", "c", "b", "c"], ["b", "c"])).toBe(1);
    expect(findSeq(["a", "b", "c", "b", "c"], ["b", "c"], 2)).toBe(3);
    expect(findSeq(["a"], [])).toBe(-1);
  });
});
