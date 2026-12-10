import { describe, expect, it } from "vitest";
import { MAX_LINE, voiceLines } from "./voiceLines";

describe("voiceLines", () => {
  it("reads the marks as the model voice does: stress in capitals, slow phrases listed, pauses as tags", () => {
    expect(voiceLines("Roll call takes *five minutes*. // It is ~still wrong~ / every day.")).toEqual([{
      text: "Roll call takes FIVE MINUTES. <long pause> It is still wrong <short pause> every day.",
      slow: ["still wrong"],
      plain: "Roll call takes five minutes. It is still wrong every day.",
    }]);
  });

  it("splits a long text at sentence ends, every line within the limit", () => {
    const sentence = "This sentence is about sixty characters long, more or less.";
    const lines = voiceLines(Array.from({ length: 20 }, () => sentence).join(" "));
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(line.text.length).toBeLessThanOrEqual(MAX_LINE);
      expect(line.text.endsWith(".")).toBe(true);
    }
  });

  it("drops any other angle brackets, which the voice route refuses", () => {
    expect(voiceLines("Latency went <5 ms.")[0]!.text).toBe("Latency went 5 ms.");
  });
});
