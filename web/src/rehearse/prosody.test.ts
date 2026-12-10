import { describe, expect, it } from "vitest";
import { flatForYou, lineProsody, MONOTONE_ST, pitchIn, pitchTrack, TRAIL_DB, usualRange, type LineProsody } from "./prosody";
import { reviewPass } from "./review";
import { buildScript } from "./script";
import { modelLine } from "./voices";

const RATE = 16_000;
const script = buildScript([{ id: "s1", title: "Opening", text: "Every class in our college starts with *five minutes* of roll call." }]);
const words = script.words;
const plain = words.map((w) => w.raw.toLowerCase().replace(/[.,]/g, ""));

/** A voice-like tone (fundamental plus two harmonics). */
function tone(pcm: Int16Array, fromMs: number, toMs: number, hz: number, amp: number): void {
  for (let s = Math.floor((fromMs * RATE) / 1000); s < Math.floor((toMs * RATE) / 1000); s++) {
    const t = s / RATE;
    pcm[s] = Math.round(amp * 32767 * (0.6 * Math.sin(2 * Math.PI * hz * t) + 0.3 * Math.sin(4 * Math.PI * hz * t) + 0.1 * Math.sin(6 * Math.PI * hz * t)));
  }
}

/** The line read at 300 ms a word (250 ms of sound each); pitch and loudness per word from the callbacks. */
function read(hzOf: (k: number) => number, ampOf: (k: number) => number = () => 0.2) {
  const heard = plain.map((word, k) => ({ word, startMs: k * 300, endMs: k * 300 + 250 }));
  const pcm = new Int16Array(((plain.length * 300 + 200) * RATE) / 1000);
  heard.forEach((w, k) => tone(pcm, w.startMs, w.endMs, hzOf(k), ampOf(k)));
  return reviewPass(script, heard, pcm, { soundAlike: true, swaps: true });
}

describe("pitch tracking", () => {
  it("finds the pitch of a voice-like tone, in semitones above 100 Hz", () => {
    const pcm = new Int16Array(RATE);
    tone(pcm, 0, 1000, 200, 0.3);
    const st = pitchIn(pitchTrack(pcm), 100, 900);
    expect(st.length).toBeGreaterThan(30);
    for (const v of st) expect(v).toBeCloseTo(12, 0); // 200 Hz is an octave above 100 Hz
  });

  it("silence has no pitch", () => {
    expect(pitchIn(pitchTrack(new Int16Array(RATE)), 0, 1000)).toEqual([]);
  });
});

describe("modulation per line", () => {
  it("a line said on one note is flat", () => {
    const line = read(() => 140).review.lines![0]!;
    expect(line.rangeSt).toBeLessThan(MONOTONE_ST);
    expect(line.monotone).toBe(true);
  });

  it("a line that rises and falls is not", () => {
    const line = read((k) => [110, 150, 190, 130, 170, 120][k % 6]!).review.lines![0]!;
    expect(line.rangeSt).toBeGreaterThan(MONOTONE_ST);
    expect(line.monotone).toBe(false);
    // Each word's own pitch against the line: the 190 Hz word sits highest, the 110 Hz word lowest.
    const st = (k: number): number => line.wordSt.find((w) => w.i === k)!.st!;
    expect(st(2)).toBeGreaterThan(st(1));
    expect(st(0)).toBeLessThan(0);
    expect(st(2)).toBeGreaterThan(0);
  });

  it("flat is judged against your own usual line, so a calm speaker isn't flagged on every line", () => {
    const at = (rangeSt: number): LineProsody => ({ seg: 0, words: [], startMs: 0, endMs: 1, rangeSt, monotone: rangeSt < MONOTONE_ST, trailDb: null, wordSt: [] });
    const calm = [at(2.6), at(2.8), at(2.4), at(1.2)];
    const usual = usualRange(calm);
    expect(usual).toBeCloseTo(2.6, 1);
    expect(calm.filter((l) => flatForYou(l, usual)).map((l) => l.rangeSt)).toEqual([1.2]);
    // Too few lines to know your usual: the flat bar alone.
    expect(usualRange(calm.slice(0, 2))).toBeNull();
    expect(flatForYou(at(2.6), null)).toBe(true);
    expect(flatForYou(at(4), null)).toBe(false);
  });

  it("a last word much quieter than the line trails off", () => {
    const last = plain.length - 1;
    const line = read(() => 140, (k) => (k === last ? 0.03 : 0.2)).review.lines![0]!;
    expect(line.trailDb).toBeGreaterThanOrEqual(TRAIL_DB);
    expect(read(() => 140).review.lines![0]!.trailDb).toBeNull();
  });

  it("a bold phrase said higher, not louder, is stressed", () => {
    const bold = new Set([plain.indexOf("five"), plain.indexOf("minutes")]);
    const stress = read((k) => (bold.has(k) ? 200 : 140)).review.stress![0]!;
    expect(stress.status).toBe("held");
    expect(stress.st).toBeGreaterThan(5);
    expect(Math.abs(stress.db!)).toBeLessThan(1);
  });

  it("lines with too few words said aren't judged", () => {
    const short = buildScript([{ id: "s1", title: "x", text: "Thank you all." }]);
    const pcm = new Int16Array(RATE);
    expect(lineProsody(short, { saidAt: [0, 300, 600], endAt: [250, 550, 850] }, ["ok", "ok", "ok"], pcm, pitchTrack(pcm))).toEqual([]);
  });
});

describe("the model's line", () => {
  it("puts bold words in capitals, and names the slow phrases", () => {
    const s = buildScript([{ id: "s1", title: "x", text: "Every class starts with *five minutes* of roll call, and ~the register is still wrong~." }]);
    const line = modelLine(s, s.words.map((w) => w.i));
    expect(line.text).toBe("Every class starts with FIVE MINUTES of roll call, and the register is still wrong.");
    expect(line.slow).toEqual(["the register is still wrong"]);
  });
});
