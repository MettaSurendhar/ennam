import { describe, expect, it } from "vitest";
import { calmSecs, paceShort, paceWord, plainPace } from "./pace";

const report = (wpm: number | null, remarks: string[]) => ({
  wpm,
  why: { pace: `${wpm} words a minute. The comfortable band is 100 to 165.` },
  remarks: remarks.map((text) => ({ good: false, text })),
});

describe("pace in plain words", () => {
  it("says too fast, good or too slow", () => {
    expect([paceWord(190), paceWord(130), paceWord(70)]).toEqual(["Too fast", "Good pace", "Too slow"]);
    expect([paceShort(190), paceShort(130), paceShort(70)]).toEqual(["Fast", "Good", "Slow"]);
  });

  it("compares the time taken with the time a calm pace takes", () => {
    expect(calmSecs(130)).toBe(60);
    const r = plainPace(report(59, ["You went slowly, at 59 words a minute. Two more runs will make it smoother."]), 187, 183);
    expect(r.why.pace).toBe("Too slow: you took 3:07 for what takes about 1:24 at a calm pace.");
    expect(r.remarks[0]!.text).toBe("You went slowly: 3:07 for what takes about 1:24 at a calm pace. Two more runs will make it smoother.");
  });

  it("rewrites only the pace remark, and leaves a run too short to judge alone", () => {
    const r = plainPace(report(200, ["Say the must-say terms: \"MongoDB\".", "You rushed at 200 words a minute. Aim for 130 to 150, and stop at every pause dot."]), 60, 200);
    expect(r.remarks[0]!.text).toBe("Say the must-say terms: \"MongoDB\".");
    expect(r.remarks[1]!.text).toMatch(/^You rushed: 1:00 for what takes about 1:32 at a calm pace\./);
    const short = report(null, []);
    expect(plainPace(short, 5, 10)).toBe(short);
  });
});
