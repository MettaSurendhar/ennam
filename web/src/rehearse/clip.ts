// Audio clips for the Groq listening trial (REHEARSAL.md §4.1). Pure: no DOM, no network.
// Whisper takes whole clips, not a stream, so the mic is cut into short clips at natural breaks.

export const CLIP_RATE = 16_000;
const FRAME = 480; // 30 ms at 16 kHz
const FRAME_MS = 30;
export const MIN_CLIP_MS = 1200; // shorter clips wait for more speech
export const MAX_CLIP_MS = 4500; // longer clips are cut at the quietest moment of their last second
export const CUT_SILENCE_MS = 300; // a break this long ends a clip
const MIN_VOICED_MS = 240; // less speech than this is treated as silence and never sent
const KEEP_SILENCE_FRAMES = 5; // silence kept around speech, so first and last sounds aren't clipped
const OVERLAP_FRAMES = 10; // a clip cut mid-speech: the next one starts 300 ms earlier, so no word is chopped
const MIN_RMS = 0.008;

/** Averages blocks of samples down to 16 kHz. */
export function downsample(input: Float32Array, fromRate: number): Float32Array {
  if (fromRate === CLIP_RATE) return input.slice();
  const ratio = fromRate / CLIP_RATE;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio);
    const b = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let k = a; k < b; k++) sum += input[k] ?? 0;
    out[i] = b > a ? sum / (b - a) : 0;
  }
  return out;
}

/** 16-bit mono PCM WAV. */
export function encodeWav(samples: Float32Array, rate = CLIP_RATE): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (at: number, s: string): void => { for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i)); };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return buffer;
}

const rms = (frame: Float32Array): number => {
  let sum = 0;
  for (const s of frame) sum += s * s;
  return Math.sqrt(sum / frame.length);
};

type Frame = { samples: Float32Array; level: number; voiced: boolean };

/** Takes 16 kHz audio as it arrives and hands back clips that end at a break in the speech. */
export class ClipCutter {
  private frames: Frame[] = [];
  private rest = new Float32Array(0);
  private noise = 0.004;
  private silentRun = 0;
  /** Speech heard so far, in ms, and the part of it in clips too short to send. */
  voicedMs = 0;
  droppedVoicedMs = 0;

  constructor(private readonly onClip: (clip: Float32Array, voicedMs: number) => void) {}

  push(samples: Float32Array): void {
    const all = new Float32Array(this.rest.length + samples.length);
    all.set(this.rest);
    all.set(samples, this.rest.length);
    let at = 0;
    for (; at + FRAME <= all.length; at += FRAME) this.frame(all.slice(at, at + FRAME));
    this.rest = all.slice(at);
  }

  /** Sends whatever speech is left (on pause or stop). */
  flush(): void {
    this.emit(this.frames.length);
    this.frames = [];
    this.silentRun = 0;
  }

  private frame(samples: Float32Array): void {
    const level = rms(samples);
    const voiced = level > Math.max(MIN_RMS, this.noise * 3);
    if (!voiced) this.noise = this.noise * 0.95 + level * 0.05;
    this.frames.push({ samples, level, voiced });
    if (voiced) this.voicedMs += FRAME_MS;
    this.silentRun = voiced ? 0 : this.silentRun + 1;

    const voicedMs = this.frames.filter((f) => f.voiced).length * FRAME_MS;
    const lengthMs = this.frames.length * FRAME_MS;
    if (voicedMs === 0 && this.frames.length > KEEP_SILENCE_FRAMES) this.frames.shift();
    else if (lengthMs >= MIN_CLIP_MS && this.silentRun * FRAME_MS >= CUT_SILENCE_MS) this.cut(this.frames.length);
    else if (lengthMs >= MAX_CLIP_MS) this.cut(this.quietestInLastSecond(), OVERLAP_FRAMES);
  }

  private quietestInLastSecond(): number {
    const from = Math.max(1, this.frames.length - Math.round(1000 / FRAME_MS));
    let best = this.frames.length;
    let level = Infinity;
    for (let i = from; i < this.frames.length; i++) {
      const f = this.frames[i]!;
      if (f.level < level) { level = f.level; best = i + 1; }
    }
    return best;
  }

  private cut(end: number, overlap = 0): void {
    this.emit(end);
    // Overlapping frames go out again in the next clip, so they count again (keeps voicedMs in step with clips).
    const kept = this.frames.slice(Math.max(0, end - overlap), end);
    this.voicedMs += kept.filter((f) => f.voiced).length * FRAME_MS;
    this.frames = this.frames.slice(Math.max(0, end - overlap));
    this.silentRun = 0;
  }

  private emit(end: number): void {
    const frames = this.frames.slice(0, end);
    const voiced = frames.filter((f) => f.voiced).length * FRAME_MS;
    if (voiced < MIN_VOICED_MS) { this.droppedVoicedMs += voiced; return; }
    const clip = new Float32Array(frames.length * FRAME);
    frames.forEach((f, i) => clip.set(f.samples, i * FRAME));
    this.onClip(clip, voiced);
  }
}
