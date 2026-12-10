import { describe, expect, it } from "vitest";
import { reviewPass } from "./review";
import { buildScript } from "./script";

// Pauses and line endings are measured from the sound, not from the recogniser's word ends, which
// often stretch over the silence after a word (REHEARSAL.md §6.2).
const RATE = 16_000;
const script = buildScript([{ id: "s1", title: "Opening", text: "Good morning everyone here. // Every class in our college starts with roll call." }]);
const plain = script.words.map((w) => w.raw.toLowerCase().replace(/[.,]/g, ""));
const breakAfter = plain.indexOf("here");

function tone(pcm: Int16Array, fromMs: number, toMs: number, amp: number): void {
  for (let s = Math.floor((fromMs * RATE) / 1000); s < Math.floor((toMs * RATE) / 1000); s++) {
    const t = s / RATE;
    pcm[s] = Math.round(amp * 32767 * (0.7 * Math.sin(2 * Math.PI * 140 * t) + 0.3 * Math.sin(4 * Math.PI * 140 * t)));
  }
}

/** Words of 250 ms, 50 ms apart, with `pauseMs` of silence at the dot. Each word's end, as heard, runs on to the next word's start. */
function run(pauseMs: number, ampOf: (k: number) => number = () => 0.2) {
  const starts: number[] = [];
  let t = 100;
  plain.forEach((_, k) => { starts.push(t); t += 300 + (k === breakAfter ? pauseMs : 0); });
  const pcm = new Int16Array(((t + 400) * RATE) / 1000);
  starts.forEach((s, k) => tone(pcm, s, s + 250, ampOf(k)));
  for (let s = 0; s < pcm.length; s++) pcm[s] = pcm[s]! + ((s * 7919) % 11) - 5; // a quiet room
  const heard = plain.map((word, k) => ({ word, startMs: starts[k]!, endMs: starts[k + 1] ?? starts[k]! + 600 }));
  return reviewPass(script, heard, pcm, { soundAlike: true, swaps: true });
}

describe("pauses from the recording", () => {
  it.each([[200, "rushed"], [800, "held"], [1500, "held"]])("a %i ms silence at the dot is measured as about that long", (pauseMs, status) => {
    const pause = run(pauseMs).delivery.pauses[0]!;
    expect(pause.gapMs!).toBeGreaterThan(pauseMs + 50 - 100);
    expect(pause.gapMs!).toBeLessThan(pauseMs + 50 + 100);
    expect(pause.status).toBe(status);
  });

  it("a last word as loud as the line doesn't trail off, though its heard end runs into silence", () => {
    const lines = run(1500).review.lines!;
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.trailDb).toBeNull();
  });
});
