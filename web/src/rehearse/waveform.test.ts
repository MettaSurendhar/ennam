import { describe, expect, it } from "vitest";
import { envelope, heights, loudLevel, pcmSample } from "./waveform";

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
});
