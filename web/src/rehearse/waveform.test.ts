import { describe, expect, it } from "vitest";
import { envelope, heights, loudLevel, pcmSample, spreadWords, stringPath, voicedSpan } from "./waveform";

// A loud stretch, silence, then a quiet stretch: 1 s each at 16 kHz.
const RATE = 16_000;
const pcm = new Int16Array(3 * RATE);
for (let k = 0; k < RATE; k++) pcm[k] = Math.round(0.5 * 32767 * Math.sin(k / 10));
for (let k = 2 * RATE; k < 3 * RATE; k++) pcm[k] = Math.round(0.1 * 32767 * Math.sin(k / 10));
const sample = pcmSample(pcm);

describe("the voice-note wave", () => {
  it("bars follow loudness: tall where loud, flat in silence, low where quiet", () => {
    const bars = heights(envelope(sample, 0, pcm.length, 3), loudLevel(sample, pcm.length));
    expect(bars[0]).toBeCloseTo(1, 1);
    expect(bars[1]).toBe(0);
    expect(bars[2]!).toBeGreaterThan(0.3);
    expect(bars[2]!).toBeLessThan(bars[0]!);
  });

  it("every line shares the recording's scale, so a quiet line looks quiet", () => {
    const loud = loudLevel(sample, pcm.length);
    const quietLine = heights(envelope(sample, 2 * RATE, 3 * RATE, 10), loud);
    for (const h of quietLine) expect(h).toBeLessThan(0.6);
  });

  it("makes as many bars as asked, never taller than 1", () => {
    const bars = heights(envelope(sample, 0, pcm.length, 80), loudLevel(sample, pcm.length) / 4);
    expect(bars).toHaveLength(80);
    for (const h of bars) expect(h).toBeLessThanOrEqual(1);
  });

  it("the string lies flat where it's quiet and swings where it's loud", () => {
    const d = stringPath([0, 0, 1, 1], 400, 60);
    const ys = d.split(/[ML]/).filter(Boolean).map((p) => Number(p.split(",")[1]));
    const quiet = ys.slice(0, 60);
    const loud = ys.slice(-120);
    expect(Math.max(...quiet) - Math.min(...quiet)).toBeLessThan(1);
    expect(Math.max(...loud) - Math.min(...loud)).toBeGreaterThan(40);
  });

  it("finds where the voice starts and stops in a clip", () => {
    expect(voicedSpan([0, 0.1, 0.8, 0.9, 0.7, 0.05])).toEqual({ from: 2 / 6, to: 5 / 6 });
  });

  it("shares a clip's voiced span out over the words by syllables", () => {
    const spans = spreadWords(["we", "tested", "it"], 0.2, 0.6);
    expect(spans[0]!.from).toBe(0.2);
    expect(spans[1]!.to - spans[1]!.from).toBeCloseTo(2 * (spans[0]!.to - spans[0]!.from), 5);
    expect(spans[2]!.to).toBeCloseTo(0.6, 5);
  });
});
