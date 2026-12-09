import { describe, expect, it } from "vitest";
import { W, idx } from "./testFixtures";

// Self-test 3 of docs/reference/listen-engine.js.
describe("the script", () => {
  it("small words: stop words and short words, but never key-term words, numbers or negations", () => {
    expect(W[idx("the")]!.small).toBe(true);
    expect(W[idx("QR")]!.small).toBe(false);
    expect(W[idx("ID")]!.small).toBe(false);
    expect(W[idx("60")]!.small).toBe(false);
    expect(W[idx("not")]!.small).toBe(false);
  });
});
