import { describe, expect, it } from "vitest";
import { parseMarkup, stripMarkupForRender } from "./markup";

describe("markup", () => {
  it("parses stress, slow and both pause types", () => {
    const result = parseMarkup("A *strong* idea ~very slowly~. / One // two.");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plainText).toBe("A strong idea very slowly. One two.");
    expect(result.tokens).toContainEqual({ type: "stress", text: "strong" });
    expect(result.tokens).toContainEqual({ type: "slow", text: "very slowly" });
    expect(result.tokens).toContainEqual({ type: "shortPause" });
    expect(result.tokens).toContainEqual({ type: "longPause" });
  });

  it("rejects stray markers and invalid pause sequences", () => {
    expect(parseMarkup("One *two").ok).toBe(false);
    expect(parseMarkup("One ~two").ok).toBe(false);
    expect(parseMarkup("One /// two").ok).toBe(false);
  });

  it("strips markup without changing readable words", () => {
    expect(stripMarkupForRender("A *strong* idea")).toBe("A strong idea");
  });
});
