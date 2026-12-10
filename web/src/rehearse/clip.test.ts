import { describe, expect, it } from "vitest";
import { CLIP_RATE, ClipCutter, MAX_CLIP_MS, downsample, encodeWav } from "./clip";

const ms = (n: number): number => Math.round((CLIP_RATE * n) / 1000);
const tone = (lengthMs: number, level = 0.3): Float32Array =>
  Float32Array.from({ length: ms(lengthMs) }, (_, i) => level * Math.sin(i / 3));
const quiet = (lengthMs: number): Float32Array => new Float32Array(ms(lengthMs));
const join = (...parts: Float32Array[]): Float32Array => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const cutterWithClips = (): { cutter: ClipCutter; clips: Float32Array[] } => {
  const clips: Float32Array[] = [];
  return { cutter: new ClipCutter((c) => clips.push(c)), clips };
};

describe("clips for the Groq trial", () => {
  it("encodes 16 kHz mono 16-bit WAV", () => {
    const wav = new DataView(encodeWav(new Float32Array([0, 0.5, -1])));
    expect(String.fromCharCode(wav.getUint8(0), wav.getUint8(1), wav.getUint8(2), wav.getUint8(3))).toBe("RIFF");
    expect(wav.getUint32(24, true)).toBe(16000);
    expect(wav.getUint32(40, true)).toBe(6);
    expect(wav.getInt16(46, true)).toBe(Math.floor(0.5 * 0x7fff));
  });

  it("downsamples 48 kHz to 16 kHz", () => {
    expect(downsample(new Float32Array(4800), 48000)).toHaveLength(1600);
  });

  it("silence alone is never sent", () => {
    const { cutter, clips } = cutterWithClips();
    cutter.push(quiet(5000));
    cutter.flush();
    expect(clips).toHaveLength(0);
  });

  it("a phrase followed by a short break becomes one clip", () => {
    const { cutter, clips } = cutterWithClips();
    cutter.push(join(quiet(300), tone(1500), quiet(400)));
    expect(clips).toHaveLength(1);
  });

  it("a short phrase waits for more speech before it is sent", () => {
    const { cutter, clips } = cutterWithClips();
    cutter.push(join(tone(400), quiet(400)));
    expect(clips).toHaveLength(0);
    cutter.flush();
    expect(clips).toHaveLength(1);
  });

  it("long speech with no break is cut, so the stage doesn't wait too long", () => {
    const { cutter, clips } = cutterWithClips();
    cutter.push(tone(MAX_CLIP_MS * 2 + 500));
    expect(clips.length).toBeGreaterThanOrEqual(2);
    for (const c of clips) expect(c.length).toBeLessThanOrEqual(ms(MAX_CLIP_MS) + 480);
  });

  it("a clip cut mid-speech overlaps the next by 300 ms, so no word is chopped", () => {
    const clips: Float32Array[] = [];
    const cutter = new ClipCutter((c) => clips.push(c));
    cutter.push(join(tone(MAX_CLIP_MS + 300), quiet(400)));
    cutter.flush();
    expect(clips.length).toBe(2);
    const first = clips[0]!;
    const tail = Array.from(first.slice(first.length - ms(300)));
    expect(Array.from(clips[1]!.slice(0, ms(300)))).toEqual(tail);
  });

  it("speech counted so far matches the clips sent, so Ennam can tell how far ahead you are", () => {
    let sent = 0;
    const cutter = new ClipCutter((_, voiced) => { sent += voiced; });
    cutter.push(join(tone(MAX_CLIP_MS + 1500), quiet(400), tone(100), quiet(2000), tone(2000)));
    cutter.flush();
    expect(cutter.voicedMs - cutter.droppedVoicedMs).toBe(sent);
  });
});

