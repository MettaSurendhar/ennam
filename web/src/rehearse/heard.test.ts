import { describe, expect, it } from "vitest";
import { collectHeard } from "./heard";

// Self-test 18 of docs/reference/listen-engine.js.
describe("collecting what was heard", () => {
  it("desktop keeps repeated phrases; Android restated results replace the earlier one", () => {
    expect(collectHeard([{ transcript: "thank you", isFinal: true }, { transcript: "thank you", isFinal: true }])).toBe("thank you thank you");
    const android = collectHeard([
      { transcript: "good morning", isFinal: true },
      { transcript: "good morning every class", isFinal: true },
      { transcript: "the teacher shows", isFinal: true },
      { transcript: "the teachers shows a QR code", isFinal: false },
    ], { cumulative: true });
    expect(android).toBe("good morning every class the teachers shows a QR code");
  });
});
