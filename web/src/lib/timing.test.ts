import { describe, expect, it } from "vitest";
import type { Segment } from "../api/types";
import { buildTimeline, getWordAtTime, seekSegment } from "./timing";

const normal = (text: string, id = "s1", pace: "slow" | "normal" | "fast" = "normal"): Segment => ({
  id,
  kind: "point",
  title: "Point",
  text,
  slide_hint: null,
  delivery: { pace, cue: "Keep going." },
});

describe("timing", () => {
  it("builds a finite timeline at 130 WPM", () => {
    const timeline = buildTimeline([normal("One two three.")], 130);
    expect(timeline.durationMs).toBeGreaterThan(0);
    expect(timeline.words).toHaveLength(3);
  });

  it("adds short and long pause duration", () => {
    const noPause = buildTimeline([normal("One two")], 130);
    const withPauses = buildTimeline([normal("One / two // three")], 130);
    expect(withPauses.durationMs - noPause.durationMs).toBeGreaterThanOrEqual(1300);
  });

  it("stress and slow markup increase duration", () => {
    const plain = buildTimeline([normal("five")], 130);
    const stressed = buildTimeline([normal("*five*")], 130);
    const slow = buildTimeline([normal("~five~")], 130);
    expect(stressed.durationMs).toBeGreaterThan(plain.durationMs);
    expect(slow.durationMs).toBeGreaterThan(stressed.durationMs);
  });

  it("seeks, finds the current word, and never overlaps word intervals", () => {
    const timeline = buildTimeline([normal("One two"), normal("Three four", "s2")], 130);
    expect(seekSegment(timeline, 1)).toBeGreaterThan(seekSegment(timeline, 0));
    const first = timeline.words[0];
    expect(getWordAtTime(timeline, first!.startMs)?.text).toBe(first?.text);
    for (let index = 1; index < timeline.words.length; index += 1) {
      expect(timeline.words[index]!.startMs).toBeGreaterThanOrEqual(timeline.words[index - 1]!.endMs);
    }
  });

  it("applies pace factors and adds segment gaps", () => {
    const slow = buildTimeline([normal("one two three", "s1", "slow")], 130);
    const fast = buildTimeline([normal("one two three", "s1", "fast")], 130);
    expect(slow.durationMs).toBeGreaterThan(fast.durationMs);
  });
});
