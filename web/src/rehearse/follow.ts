// "You are here" follows your voice (REHEARSAL.md §7.1). Pure: no DOM.
// A recogniser confirms a word only after hearing the next one or two, so gold trails the voice by
// about a second. Your syllables, though, are heard on this device at once: counted from the
// loudness of the audio, they move the marker on through the words still to be confirmed, at most
// MAX_LEAD words ahead. Gold still waits for the recogniser.
import type { ScriptWord } from "./types";

export const MAX_LEAD = 3; // words "You are here" may run ahead of the last word heard
export const RECOGNISER_LAG_MS = 700; // how far behind your voice the recogniser's words usually are

const FRAME_MS = 10;
const RATE = 16_000;
const FRAME = (RATE * FRAME_MS) / 1000;
const RISE_DB = 6; // a syllable: the loudness rises this much from the dip before it (tuned on a synthetic reading of the demo talk)
const MIN_GAP_MS = 130; // and comes at least this long after the last one
const ABOVE_FLOOR_DB = 12; // and is this much louder than the room

/** Syllables in a written word, roughly: groups of vowels, a silent final "e" dropped. Numbers count by digits. */
export function syllablesOf(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!w) return 0;
  if (/^\d+$/.test(w)) return Math.max(1, Math.floor(w.length * 1.5));
  const groups = w.replace(/e$/, "").match(/[aeiouy]+/g)?.length ?? 0;
  return Math.max(1, groups);
}

/** Counts syllables in 16 kHz audio as it arrives: each rise in loudness out of a dip is one. */
export class SyllableCounter {
  count = 0;
  private rest = new Float32Array(0);
  private floor = -60;
  private smooth = -90;
  private valley = -90;
  private peak = -90;
  private rising = false;
  private sinceLast = Infinity;
  /** When each syllable was heard (ms, from the caller's clock). */
  readonly times: number[] = [];

  push(samples: Float32Array, now: number): void {
    const all = new Float32Array(this.rest.length + samples.length);
    all.set(this.rest);
    all.set(samples, this.rest.length);
    const frames = Math.floor(all.length / FRAME);
    for (let f = 0; f < frames; f++) {
      let sum = 0;
      for (let k = f * FRAME; k < (f + 1) * FRAME; k++) sum += all[k]! * all[k]!;
      const db = 10 * Math.log10(sum / FRAME + 1e-10);
      // The room's level: follows quiet frames quickly, loud ones slowly.
      this.floor = db < this.floor ? this.floor * 0.7 + db * 0.3 : this.floor * 0.999 + db * 0.001;
      this.smooth = this.smooth * 0.5 + db * 0.5;
      this.sinceLast += FRAME_MS;
      this.frame(now - (frames - 1 - f) * FRAME_MS);
    }
    this.rest = all.slice(frames * FRAME);
  }

  private frame(at: number): void {
    const level = this.smooth;
    if (this.rising) {
      if (level > this.peak) this.peak = level;
      else if (this.peak - level >= RISE_DB / 2) { this.rising = false; this.valley = level; }
      return;
    }
    if (level < this.valley) this.valley = level;
    if (level - this.valley >= RISE_DB && level - this.floor >= ABOVE_FLOOR_DB && this.sinceLast >= MIN_GAP_MS) {
      this.rising = true;
      this.peak = level;
      this.sinceLast = 0;
      this.count++;
      this.times.push(at);
    }
  }

  /** Syllables heard up to a moment. */
  countAt(t: number): number {
    let n = 0;
    while (n < this.times.length && this.times[n]! <= t) n++;
    return n;
  }
}

/**
 * Where "You are here" sits: the next word the recogniser expects (pos), moved on by the syllables
 * heard since then. A word is passed once at least half its syllables are heard.
 */
export function leadPosition(words: ScriptWord[], pos: number, syllables: number, maxLead = MAX_LEAD): number {
  let at = pos;
  let left = syllables;
  while (at < words.length && at - pos < maxLead) {
    const need = syllablesOf(words[at]!.raw);
    if (left < Math.max(1, need / 2)) break;
    left -= need;
    at++;
  }
  return at;
}
