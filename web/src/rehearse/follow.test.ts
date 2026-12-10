import { describe, expect, it } from "vitest";
import { leadPosition, MAX_LEAD, SyllableCounter, syllablesOf } from "./follow";
import { buildScript } from "./script";

const RATE = 16_000;

/** Bursts of a tone (like syllables) with quiet between, over a faint room noise. */
function speech(bursts: number, burstMs = 160, gapMs = 110): Float32Array {
  const out = new Float32Array(Math.round(((bursts * (burstMs + gapMs) + 200) * RATE) / 1000));
  let seed = 1;
  for (let i = 0; i < out.length; i++) { seed = (seed * 16807) % 2147483647; out[i] = ((seed / 2147483647) - 0.5) * 0.002; }
  for (let b = 0; b < bursts; b++) {
    const start = Math.round(((100 + b * (burstMs + gapMs)) * RATE) / 1000);
    for (let k = 0; k < (burstMs * RATE) / 1000; k++) out[start + k]! += 0.3 * Math.sin((2 * Math.PI * 150 * k) / RATE);
  }
  return out;
}

/** Feeds audio in blocks, as the microphone does. */
function count(audio: Float32Array): SyllableCounter {
  const c = new SyllableCounter();
  for (let at = 0, t = 0; at < audio.length; at += 1365, t += (1365 / RATE) * 1000) c.push(audio.subarray(at, at + 1365), t);
  return c;
}

describe("counting syllables from the sound", () => {
  it("counts each burst once", () => {
    expect(count(speech(6)).count).toBe(6);
    expect(count(speech(10, 140, 90)).count).toBe(10);
  });

  it("silence and a steady sound aren't counted as many syllables", () => {
    expect(count(speech(0)).count).toBe(0);
    expect(count(speech(1, 2000)).count).toBe(1);
  });

  it("remembers when each was heard", () => {
    const c = count(speech(4));
    expect(c.times).toHaveLength(4);
    expect(c.countAt(c.times[1]!)).toBe(2);
    expect(c.countAt(-1)).toBe(0);
  });
});

describe("syllables in a written word", () => {
  it("counts vowel groups, roughly", () => {
    expect(["good", "attendance", "college", "five", "students", "QR", "60"].map(syllablesOf)).toEqual([1, 3, 2, 1, 2, 1, 3]);
  });
});

describe("where You are here sits", () => {
  const s = buildScript([{ id: "s1", title: "x", text: "Every class in our college starts with five minutes of roll call." }]);
  const w = s.words;

  it("stays at the recogniser's word until syllables are heard", () => {
    expect(leadPosition(w, 2, 0)).toBe(2);
  });

  it("moves on a word once half its syllables are heard", () => {
    // "in" (1), "our" (1), "college" (2)
    expect(leadPosition(w, 2, 1)).toBe(3);
    expect(leadPosition(w, 2, 2)).toBe(4);
    expect(leadPosition(w, 2, 3)).toBe(5);
  });

  it("never runs more than MAX_LEAD words ahead, or past the end", () => {
    expect(leadPosition(w, 2, 50)).toBe(2 + MAX_LEAD);
    expect(leadPosition(w, w.length - 1, 50)).toBe(w.length);
  });
});
