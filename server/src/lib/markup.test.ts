import { describe, expect, it } from "vitest";
import { stripMarkup, validateMarkup } from "./markup.js";

describe("server markup", () => {
  it("strips supported markup", () => {
    expect(stripMarkup("A *strong* idea ~slowly~. / Next // close")).toBe(
      "A strong idea slowly. Next close",
    );
  });

  it("rejects stray markers", () => {
    expect(validateMarkup("A *broken idea").ok).toBe(false);
    expect(validateMarkup("A ~broken idea").ok).toBe(false);
  });

  it("rejects empty or invalid pause text", () => {
    expect(validateMarkup("* *").ok).toBe(false);
    expect(validateMarkup("Hello /// there").ok).toBe(false);
  });
});
