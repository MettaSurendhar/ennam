// A line's sound as a string (REHEARSAL.md §8.2): one line that swings wider where the voice is
// louder and lies flat in silence. Pure: no DOM, no audio playback.

export const BARS = 80;
const FRAME = 320; // 20 ms at 16 kHz, for the run's loud level

/** Loudness (RMS) of each of `bars` equal slices of samples [from, to). */
export function envelope(sample: (k: number) => number, from: number, to: number, bars: number = BARS): number[] {
  const out: number[] = [];
  const width = (to - from) / bars;
  for (let b = 0; b < bars; b++) {
    const a = Math.floor(from + b * width);
    const e = Math.max(a + 1, Math.floor(from + (b + 1) * width));
    let sum = 0;
    for (let k = a; k < e; k++) sum += sample(k) ** 2;
    out.push(Math.sqrt(sum / (e - a)));
  }
  return out;
}

/** A loud vowel's level in a recording (95th percentile of 20 ms frames), so every line's wave shares one scale. */
export function loudLevel(sample: (k: number) => number, length: number): number {
  const frames: number[] = [];
  for (let a = 0; a + FRAME <= length; a += FRAME) {
    let sum = 0;
    for (let k = a; k < a + FRAME; k++) sum += sample(k) ** 2;
    frames.push(Math.sqrt(sum / FRAME));
  }
  if (frames.length === 0) return 1;
  frames.sort((x, y) => x - y);
  return frames[Math.floor(0.95 * (frames.length - 1))]! || 1;
}

/** Bar heights from 0 to 1. A square root keeps quiet words visible beside loud ones. */
export const heights = (env: number[], loud: number): number[] => env.map((v) => Math.min(1, Math.sqrt(v / loud)));

/** The samples of 16-bit PCM as numbers from -1 to 1. */
export const pcmSample = (pcm: Int16Array) => (k: number): number => (pcm[k] ?? 0) / 32768;

const POINTS = 360;
const CYCLES = 46; // swings across the whole line

/** The string's SVG path: a sine whose swing follows the loudness, flat where it's quiet. */
export function stringPath(bars: number[], width: number, height: number): string {
  const mid = height / 2;
  const reach = mid - 3;
  const at = (x: number): number => {
    const f = x * (bars.length - 1);
    const k = Math.floor(f);
    const a = bars[k] ?? 0;
    const b = bars[Math.min(bars.length - 1, k + 1)] ?? a;
    return a + (b - a) * (f - k);
  };
  let d = "";
  for (let p = 0; p <= POINTS; p++) {
    const x = p / POINTS;
    const y = mid - at(x) * reach * Math.sin(2 * Math.PI * CYCLES * x);
    d += `${p ? "L" : "M"}${(x * width).toFixed(1)},${y.toFixed(1)}`;
  }
  return d;
}

const QUIET = 0.25;

/** Where the voice starts and stops in a clip, as fractions (leading and trailing quiet left out). */
export function voicedSpan(bars: number[]): { from: number; to: number } {
  const first = bars.findIndex((h) => h >= QUIET);
  if (first < 0) return { from: 0, to: 1 };
  let last = bars.length - 1;
  while (last > first && bars[last]! < QUIET) last--;
  return { from: first / bars.length, to: (last + 1) / bars.length };
}

const syllables = (word: string): number => Math.max(1, (word.toLowerCase().match(/[aeiouy]+/g) ?? []).length);

/**
 * Where each word likely sits in a clip with no word times (the model's), shared out over the
 * voiced span by syllables. An estimate: close enough to point at a word, not to time it.
 */
export function spreadWords(words: string[], from: number, to: number): { from: number; to: number }[] {
  const counts = words.map(syllables);
  const total = counts.reduce((a, b) => a + b, 0);
  let at = from;
  return counts.map((c) => {
    const span = { from: at, to: at + ((to - from) * c) / total };
    at = span.to;
    return span;
  });
}
