// Modulation from the run's recording (REHEARSAL.md §8.2). Pure: no DOM, no network.
// Pitch is tracked with a small YIN detector on 8 kHz audio (a speaking voice sits between 75 and
// 400 Hz). With each word's time from the careful pass, every line gets its pitch range (a flat
// line is monotone), its last word's loudness (trailing off), and each word's pitch, so the report
// can lift the words that rose and drop the ones that fell.
import type { WordTimes } from "./wordTimes";
import type { Script, WordState } from "./types";

export const MONOTONE_ST = 3; // a line whose pitch moves less than this (10th to 90th percentile) is flat
export const TRAIL_DB = 6; // a sentence's last word this much quieter than the rest of its line trails off
export const STRESS_ST = 1.5; // a bold word this much higher than its line is stressed (or STRESS_DB louder)
export const FLAT_OF_YOURS = 0.6; // a flat line also moves less than this share of your usual line
const MIN_LINES_FOR_USUAL = 3;

const IN_RATE = 16_000;
const RATE = 8_000;
const FRAME = 240; // 30 ms
const HOP = 160; // 20 ms
const MIN_HZ = 75;
const MAX_HZ = 400;
const YIN_THRESHOLD = 0.15;
const MIN_RMS = 0.01;
const MIN_LINE_WORDS = 5;
const MIN_VOICED_FRAMES = 10;

/** Pitch every 20 ms in semitones above 100 Hz, or null where there's no voice. */
export type PitchTrack = { hopMs: number; st: (number | null)[] };

export function pitchTrack(pcm: Int16Array): PitchTrack {
  const n = Math.floor(pcm.length / 2);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = (pcm[2 * i]! + pcm[2 * i + 1]!) / 65536;
  const minTau = Math.floor(RATE / MAX_HZ);
  const maxTau = Math.ceil(RATE / MIN_HZ);
  const d = new Float32Array(maxTau + 1);
  const st: (number | null)[] = [];
  for (let at = 0; at + FRAME + maxTau <= n; at += HOP) {
    let energy = 0;
    for (let k = 0; k < FRAME; k++) energy += x[at + k]! ** 2;
    if (Math.sqrt(energy / FRAME) < MIN_RMS) { st.push(null); continue; }
    // Cumulative mean normalised difference, lag by lag. The period is the bottom of the first dip
    // under the threshold, so the search stops as soon as that dip turns back up.
    let running = 0;
    let tau = -1;
    for (let t = 1; t <= maxTau; t++) {
      let sum = 0;
      for (let k = 0; k < FRAME; k++) { const diff = x[at + k]! - x[at + k + t]!; sum += diff * diff; }
      running += sum;
      d[t] = running > 0 ? (sum * t) / running : 1;
      if (tau < 0) { if (t >= minTau && d[t]! < YIN_THRESHOLD) tau = t; }
      else if (d[t]! < d[tau]!) tau = t;
      else break;
    }
    if (tau < 0) { st.push(null); continue; }
    st.push(12 * Math.log2(RATE / tau / 100));
  }
  return { hopMs: (HOP / RATE) * 1000, st };
}

/** The pitch values heard between two times (ms). */
export function pitchIn(track: PitchTrack, fromMs: number, toMs: number): number[] {
  const a = Math.max(0, Math.floor(fromMs / track.hopMs));
  const b = Math.min(track.st.length, Math.ceil(toMs / track.hopMs));
  const out: number[] = [];
  for (let i = a; i < b; i++) { const v = track.st[i]; if (v !== null && v !== undefined) out.push(v); }
  return out;
}

const quantile = (xs: number[], q: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]!;
};
export const median = (xs: number[]): number => quantile(xs, 0.5);

/** Loudness of a stretch of 16 kHz PCM, in dB (relative). */
export function levelDb(pcm: Int16Array, startMs: number, endMs: number): number | null {
  const a = Math.max(0, Math.floor((startMs * IN_RATE) / 1000));
  const b = Math.min(pcm.length, Math.ceil((endMs * IN_RATE) / 1000));
  if (b - a < IN_RATE / 100) return null; // under 10 ms
  let sum = 0;
  for (let k = a; k < b; k++) sum += (pcm[k]! / 32768) ** 2;
  const rms = Math.sqrt(sum / (b - a));
  return rms > 0 ? 20 * Math.log10(rms) : null;
}

export type LineProsody = {
  seg: number;
  /** Script word indices of the line. */
  words: number[];
  startMs: number;
  endMs: number;
  /** Pitch range in semitones (10th to 90th percentile), and whether that's flat. */
  rangeSt: number;
  monotone: boolean;
  /** How much quieter the sentence's last word was than the rest of the line (dB), when it trailed off. */
  trailDb: number | null;
  /** Each timed word's pitch, in semitones above the line's median (null: no voice heard on it). */
  wordSt: { i: number; st: number | null }[];
};

/** Each line said with enough words and voice to judge. */
export function lineProsody(script: Script, times: WordTimes, states: WordState[], pcm: Int16Array, track: PitchTrack): LineProsody[] {
  const out: LineProsody[] = [];
  script.segs.forEach((g, seg) => {
    for (const line of g.lines) {
      const timed = line.words.filter((i) => states[i] === "ok" && times.saidAt[i] !== undefined && times.endAt[i] !== undefined);
      if (timed.length < MIN_LINE_WORDS) continue;
      const startMs = times.saidAt[timed[0]!]!;
      const endMs = times.endAt[timed[timed.length - 1]!]!;
      const pitch = pitchIn(track, startMs, endMs);
      if (endMs <= startMs || pitch.length < MIN_VOICED_FRAMES) continue;
      const rangeSt = Math.round((quantile(pitch, 0.9) - quantile(pitch, 0.1)) * 10) / 10;
      const last = line.words[line.words.length - 1]!;
      let trailDb: number | null = null;
      if (/[.!?]$/.test(script.words[last]!.raw) && timed.includes(last)) {
        const lastDb = levelDb(pcm, times.saidAt[last]!, times.endAt[last]!);
        const others = timed.filter((i) => i !== last).flatMap((i) => { const l = levelDb(pcm, times.saidAt[i]!, times.endAt[i]!); return l === null ? [] : [l]; });
        const drop = lastDb !== null && others.length ? median(others) - lastDb : 0;
        if (drop >= TRAIL_DB) trailDb = Math.round(drop * 10) / 10;
      }
      const mid = median(pitch);
      const wordSt = timed.map((i) => {
        const own = pitchIn(track, times.saidAt[i]!, times.endAt[i]!);
        return { i, st: own.length >= 2 ? Math.round((median(own) - mid) * 10) / 10 : null };
      });
      out.push({ seg, words: line.words, startMs, endMs, rangeSt, monotone: rangeSt < MONOTONE_ST, trailDb, wordSt });
    }
  });
  return out;
}

/** Your usual pitch range across a line in this run (the median line), or null with too few lines. */
export function usualRange(lines: LineProsody[]): number | null {
  return lines.length >= MIN_LINES_FOR_USUAL ? median(lines.map((l) => l.rangeSt)) : null;
}

/** Flat for you: under the flat bar, and well under your own usual line, so a calm speaker isn't flagged on every line. */
export const flatForYou = (line: LineProsody, usual: number | null): boolean =>
  line.monotone && (usual === null || line.rangeSt < usual * FLAT_OF_YOURS);

const VOICE_FRAME_MS = 10;
const MIN_VOICE_DB = 6; // above the room
const VOICE_SHARE = 0.4; // of the way from the room's level to a loud vowel

/**
 * Each word's end, moved back to where the voice stops. A recogniser often stretches a word's end
 * over the silence after it, which hides pauses and makes the last word of a line look quiet.
 * The room's level is the run's 10th percentile frame, a loud vowel its 90th.
 */
export function trimToVoice(times: WordTimes, pcm: Int16Array): WordTimes {
  const per = (IN_RATE * VOICE_FRAME_MS) / 1000;
  const n = Math.floor(pcm.length / per);
  if (n === 0) return times;
  const db = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    let sum = 0;
    for (let k = f * per; k < (f + 1) * per; k++) sum += (pcm[k]! / 32768) ** 2;
    db[f] = sum > 0 ? 10 * Math.log10(sum / per) : -120;
  }
  const sorted = Array.from(db).sort((a, b) => a - b);
  const room = sorted[Math.floor(0.1 * (n - 1))]!;
  const loud = sorted[Math.floor(0.9 * (n - 1))]!;
  const voiced = room + Math.max(MIN_VOICE_DB, (loud - room) * VOICE_SHARE);
  const endAt = times.endAt.map((end, i) => {
    const start = times.saidAt[i];
    if (end === undefined || start === undefined) return end;
    for (let f = Math.min(n, Math.ceil(end / VOICE_FRAME_MS)) - 1; f >= Math.floor(start / VOICE_FRAME_MS); f--) {
      if (db[f]! >= voiced) return Math.min(end, (f + 1) * VOICE_FRAME_MS);
    }
    return end;
  });
  return { saidAt: times.saidAt, endAt };
}
