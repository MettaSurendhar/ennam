import { describe, expect, it } from "vitest";
import { heardTokens, normWord } from "./normalize";

// Self-tests 1–2 of docs/reference/listen-engine.js.
describe("normalising", () => {
  it("normalises numbers, symbols, dots, hyphens and apostrophes", () => {
    expect(normWord("Node.js")).toBe("nodejs");
    expect(normWord("student's")).toBe("students");
    expect(normWord("Sixty")).toBe("60");
    expect(normWord("sixty-five")).toBe("65");
    expect(normWord("geo-fencing")).toBe("geofencing");
    expect(normWord("constructor")).toBe("constructor");
    expect(heardTokens("sixty five students, 91% done")).toEqual(["65", "students", "91", "percent", "done"]);
  });

  it("spoken numbers become digits, and runs that are not one number stay apart", () => {
    expect(heardTokens("four hundred twelve crore")).toEqual(["412", "crore"]);
    expect(heardTokens("four hundred and twelve")).toEqual(["412"]);
    expect(heardTokens("two thousand five hundred students")).toEqual(["2500", "students"]);
    expect(heardTokens("twenty twenty six")).toEqual(["20", "26"]);
    expect(heardTokens("one and a half")).toEqual(["1", "and", "a", "half"]);
    expect(heardTokens("zero proxy entries")).toEqual(["0", "proxy", "entries"]);
  });
});
