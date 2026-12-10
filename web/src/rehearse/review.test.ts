import { describe, expect, it } from "vitest";
import { encodePcmWav } from "./clip";
import type { TimedWord } from "./deepgramResults";
import { levelDb } from "./prosody";
import { heardInstead, joinPcm, partPace, reviewLive, reviewPass, speechSecs, stressMarks } from "./review";
import { buildScript } from "./script";
import { matchHeard } from "./matcher";
import { heardTokens } from "./normalize";

const RATE = 16_000;
const script = buildScript([{ id: "s1", title: "Opening", text: "Every class in our college starts with *five minutes* of roll call, and some students answer for friends." }]);
const words = script.words;
const plain = words.map((w) => w.raw.toLowerCase().replace(/[.,]/g, ""));

/** The line read at 300 ms a word (250 ms of sound each), and its audio: stressed words at `loud`. */
function read(loud: number, said = plain): { heard: TimedWord[]; pcm: Int16Array } {
  const heard = said.map((word, k) => ({ word, startMs: k * 300, endMs: k * 300 + 250 }));
  const pcm = new Int16Array((said.length * 300 * RATE) / 1000);
  heard.forEach((w, k) => {
    const amp = words[k]?.stress ? loud : 0.1;
    for (let s = (w.startMs * RATE) / 1000; s < (w.endMs * RATE) / 1000; s++) pcm[s] = Math.round(amp * 32767 * Math.sin(s / 7));
  });
  return { heard, pcm };
}

const options = { soundAlike: true, swaps: true };

describe("stress from the recording", () => {
  it("finds the bold phrase", () => {
    expect(stressMarks(script)).toEqual([{ start: plain.indexOf("five"), end: plain.indexOf("minutes") }]);
  });

  it("a bold phrase clearly louder than its line is stressed", () => {
    const { heard, pcm } = read(0.25);
    const stress = reviewPass(script, heard, pcm, options).review.stress!;
    expect(stress[0]).toMatchObject({ status: "held" });
    expect(stress[0]!.db).toBeGreaterThan(7);
  });

  it("a bold phrase said like the rest of its line isn't", () => {
    const { heard, pcm } = read(0.1);
    const stress = reviewPass(script, heard, pcm, options).review.stress!;
    expect(stress[0]).toMatchObject({ status: "rushed" });
    expect(Math.abs(stress[0]!.db!)).toBeLessThan(0.5);
  });

  it("loudness is measured in dB, and too short a stretch isn't measured", () => {
    const pcm = new Int16Array(RATE).fill(3277); // 0.1 of full scale
    expect(levelDb(pcm, 0, 500)).toBeCloseTo(-20, 0);
    expect(levelDb(pcm, 0, 5)).toBeNull();
  });
});

describe("the careful pass", () => {
  it("times every word, so pace and speaking time come from the audio", () => {
    const { heard, pcm } = read(0.25);
    const { match, review } = reviewPass(script, heard, pcm, options);
    expect(match.states.every((s) => s === "ok")).toBe(true);
    expect(review.source).toBe("pass");
    expect(review.speechSecs).toBeCloseTo(((plain.length - 1) * 300 + 250) / 1000, 3);
    // A word every 300 ms: faster than calm (130 words a minute is a word every 460 ms).
    const pace = review.pace[0]!;
    expect(Math.abs(pace.secs! - review.speechSecs!)).toBeLessThan(0.051); // rounded to 0.1 s
    expect(pace.calmSecs!).toBeGreaterThan(pace.secs!);
    expect(pace.wpm).toBeGreaterThan(165);
  });

  it("missed words show what was heard in their place", () => {
    // "college starts" said as "garage": two content words, one word heard instead.
    const said = plain.flatMap((w) => (w === "college" ? ["garage"] : w === "starts" ? [] : [w]));
    const { heard, pcm } = read(0.25, said);
    const { match, review } = reviewPass(script, heard, pcm, options);
    const a = plain.indexOf("college");
    const b = plain.indexOf("starts");
    expect([match.states[a], match.states[b]]).toEqual(["bad", "bad"]);
    // Between "our" and "five": the small word "with" was heard there too.
    expect(heardInstead(review.times, match.states, review.heard, a, b)).toBe("garage with");
    // "five" is confirmed only once "minutes" is heard, but keeps its own time.
    expect(review.times.saidAt[plain.indexOf("five")]).toBe(heard.find((w) => w.word === "five")!.startMs);
  });
});

describe("without a recording", () => {
  it("uses the live times, and doesn't judge stress", () => {
    const match = matchHeard(words, heardTokens(plain.join(" ")), options);
    const saidAt = words.map((_, i) => i * 400);
    const { review } = reviewLive(script, match, saidAt, true);
    expect(review.source).toBe("live");
    expect(review.stress).toBeNull();
    expect(review.speechSecs).toBeCloseTo(((words.length - 1) * 400) / 1000, 3);
  });

  it("with Groq, timing isn't judged, but speaking time still is", () => {
    const match = matchHeard(words, heardTokens(plain.join(" ")), options);
    const saidAt = words.map((_, i) => i * 400);
    const { delivery, review } = reviewLive(script, match, saidAt, false);
    expect(delivery.slows.every((s) => s.status === "open")).toBe(true);
    expect(review.pace[0]!.wpm).toBeNull();
    expect(review.speechSecs).not.toBeNull();
  });
});

describe("helpers", () => {
  it("speaking time needs two words", () => {
    expect(speechSecs({ saidAt: [1000], endAt: [1200] })).toBeNull();
  });

  it("a part with fewer than 5 timed words has no pace", () => {
    const times = { saidAt: [0, 300, 600], endAt: [] };
    expect(partPace(script, times, words.map(() => "ok"))[0]!.wpm).toBeNull();
  });

  it("the streamed chunks join, and become a 16 kHz WAV", () => {
    const pcm = joinPcm([new Int16Array([1, 2]).buffer, new Int16Array([3]).buffer]);
    expect(Array.from(pcm)).toEqual([1, 2, 3]);
    const wav = new DataView(encodePcmWav(pcm));
    expect(wav.byteLength).toBe(44 + 6);
    expect(wav.getUint32(24, true)).toBe(16000);
    expect(wav.getInt16(44 + 4, true)).toBe(3);
  });
});
