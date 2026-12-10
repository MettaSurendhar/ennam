// A line's sound as a voice-note wave (REHEARSAL.md §8.2): bars as tall as the voice is loud.
// Pure: no DOM, no audio playback.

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
