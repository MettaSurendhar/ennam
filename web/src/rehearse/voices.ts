// The two voices in the report (REHEARSAL.md §8.2): "Play yours" plays a line from the run's
// recording, kept in memory only; "Play a model" reads the line as its marks ask, with Gemini TTS
// when the server has a key, else with the browser's own voice.
import { api, ApiClientError } from "../api/client";
import type { Script } from "./types";
import { BARS, envelope, heights, loudLevel } from "./waveform";

const PCM_RATE = 16_000;

/** The line as the model should say it: bold words in capitals (Gemini stresses those), and the slow phrases. */
export type ModelLine = { text: string; slow: string[]; pieces: { text: string; stress: boolean; slow: boolean }[] };

export function modelLine(script: Script, words: number[]): ModelLine {
  const pieces: ModelLine["pieces"] = [];
  for (const i of words) {
    const w = script.words[i]!;
    const last = pieces[pieces.length - 1];
    if (last && last.stress === w.stress && last.slow === w.slow) last.text += ` ${w.raw}`;
    else pieces.push({ text: w.raw, stress: w.stress, slow: w.slow });
  }
  return {
    text: pieces.map((p) => (p.stress ? p.text.toUpperCase() : p.text)).join(" "),
    slow: pieces.filter((p) => p.slow).map((p) => p.text.replace(/[.,;:!?]+$/, "")),
    pieces,
  };
}

let stopCurrent: (() => void) | null = null;
let position: (() => number) | null = null;
const stop = (): void => { stopCurrent?.(); stopCurrent = null; position = null; };

/** How far through the clip playing now, from 0 to 1, or null when nothing plays. */
export const progress = (): number | null => position?.() ?? null;

/** Plays part of the recording, from startMs to endMs. */
export function playYours(pcm: Int16Array, startMs: number, endMs: number, onEnd: () => void): void {
  stop();
  const a = Math.max(0, Math.floor((startMs * PCM_RATE) / 1000));
  const b = Math.min(pcm.length, Math.ceil((endMs * PCM_RATE) / 1000));
  const context = new AudioContext();
  const buffer = context.createBuffer(1, Math.max(1, b - a), PCM_RATE);
  const data = buffer.getChannelData(0);
  for (let k = a; k < b; k++) data[k - a] = pcm[k]! / 32768;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.onended = () => { position = null; void context.close(); onEnd(); };
  stopCurrent = () => { source.onended = null; source.stop(); void context.close(); onEnd(); };
  const began = context.currentTime;
  position = () => Math.min(1, (context.currentTime - began) / buffer.duration);
  source.start();
}

let geminiMissing = false;
const cache = new Map<string, Promise<string>>();

function playUrl(url: string, onEnd: () => void): void {
  const audio = new Audio(url);
  audio.onended = () => { position = null; onEnd(); };
  stopCurrent = () => { audio.onended = null; audio.pause(); onEnd(); };
  position = () => (audio.duration > 0 ? Math.min(1, audio.currentTime / audio.duration) : 0);
  void audio.play();
}

/** The browser's voice, piece by piece: bold words higher and a little slower, slow phrases slower. */
function speakPieces(line: ModelLine, onEnd: () => void): void {
  const synth = window.speechSynthesis;
  synth.cancel();
  const voice = synth.getVoices().find((v) => v.lang === "en-IN") ?? null;
  line.pieces.forEach((p, k) => {
    const u = new SpeechSynthesisUtterance(p.text);
    if (voice) u.voice = voice;
    u.lang = "en-IN";
    u.rate = p.slow ? 0.72 : p.stress ? 0.85 : 0.95;
    u.pitch = p.stress ? 1.3 : 1;
    if (k === line.pieces.length - 1) u.onend = onEnd;
    synth.speak(u);
  });
  stopCurrent = () => { synth.cancel(); onEnd(); };
}

const keyOf = (line: ModelLine): string => `${line.text}|${line.slow.join("|")}`;

/** The model's clip for a line, fetched once. Throws if Gemini can't read it. */
async function modelClip(line: ModelLine): Promise<string> {
  const key = keyOf(line);
  let url = cache.get(key);
  if (!url) {
    url = api.modelLine(line.text, line.slow).then((blob) => URL.createObjectURL(blob));
    cache.set(key, url);
  }
  try {
    return await url;
  } catch (error) {
    cache.delete(key);
    if (error instanceof ApiClientError && error.code === "KEY_NOT_SET") geminiMissing = true;
    throw error;
  }
}

/** Fetches the model's clips ahead, one at a time, so "Play a model" starts at once. Failures wait for the click. */
export async function prefetchModels(lines: ModelLine[]): Promise<void> {
  for (const line of lines) {
    if (geminiMissing) return;
    try { await modelClip(line); } catch { /* tried again when played */ }
  }
}

/** The model's wave for a line, once its clip has been fetched (by prefetching or playing it). */
export async function modelWave(line: ModelLine): Promise<number[] | null> {
  const clip = cache.get(keyOf(line));
  if (!clip) return null;
  try {
    const bytes = await (await fetch(await clip)).arrayBuffer();
    const context = new OfflineAudioContext(1, 1, PCM_RATE);
    const data = (await context.decodeAudioData(bytes)).getChannelData(0);
    const sample = (k: number): number => data[k] ?? 0;
    return heights(envelope(sample, 0, data.length, BARS), loudLevel(sample, data.length));
  } catch {
    return null;
  }
}

/** Reads the line as marked. Resolves with which voice was used. */
export async function playModel(line: ModelLine, onEnd: () => void): Promise<"gemini" | "browser"> {
  stop();
  if (!geminiMissing) {
    try {
      playUrl(await modelClip(line), onEnd);
      return "gemini";
    } catch { /* the browser's voice below */ }
  }
  if (!("speechSynthesis" in window)) { onEnd(); return "browser"; }
  speakPieces(line, onEnd);
  return "browser";
}

export const stopVoices = stop;
