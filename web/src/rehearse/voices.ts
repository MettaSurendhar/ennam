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
// A clip that ended by itself leaves nothing to stop: a later stop() must not end the next clip's card.
const ended = (onEnd: () => void) => (): void => { stopCurrent = null; position = null; onEnd(); };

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
  const finish = ended(onEnd);
  source.onended = () => { void context.close(); finish(); };
  stopCurrent = () => { source.onended = null; source.stop(); void context.close(); onEnd(); };
  const began = context.currentTime;
  position = () => Math.min(1, (context.currentTime - began) / buffer.duration);
  source.start();
}

let geminiMissing = false;
// After Gemini says its limit is reached, new lines use the browser's voice for a while instead of asking again.
const LIMIT_PAUSE_MS = 60_000;
let limitedUntil = 0;
let lastProblem = "";
const cache = new Map<string, Promise<string>>();
// Which Gemini key list and number read each clip, for ?debug=1.
const keyNames = new Map<string, string | null>();

function playUrl(url: string, onEnd: () => void): void {
  const audio = new Audio(url);
  audio.onended = ended(onEnd);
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
    if (k === line.pieces.length - 1) u.onend = ended(onEnd);
    synth.speak(u);
  });
  stopCurrent = () => { synth.cancel(); onEnd(); };
}

const keyOf = (line: ModelLine): string => `${line.text}|${line.slow.join("|")}`;
// Cards waiting for a clip that hasn't been asked for yet (fetched ahead, or on its first play).
const waiters = new Map<string, ((clip: Promise<string>) => void)[]>();
const clipFor = (key: string): Promise<string> =>
  cache.get(key) ?? new Promise((resolve) => waiters.set(key, [...(waiters.get(key) ?? []), resolve]));

/** The model's clip for a line, fetched once. Throws if Gemini can't read it. */
async function modelClip(line: ModelLine): Promise<string> {
  const key = keyOf(line);
  let url = cache.get(key);
  if (!url) {
    url = api.modelLine(line.text, line.slow, "model").then(({ audio, keyName }) => { keyNames.set(key, keyName); return URL.createObjectURL(audio); });
    cache.set(key, url);
    const waiting = waiters.get(key) ?? [];
    waiters.delete(key);
    waiting.forEach((resolve) => resolve(url!));
  }
  try {
    return await url;
  } catch (error) {
    cache.delete(key);
    if (error instanceof ApiClientError && error.code === "KEY_NOT_SET") geminiMissing = true;
    if (error instanceof ApiClientError && error.code === "RATE_LIMITED") limitedUntil = Date.now() + LIMIT_PAUSE_MS;
    lastProblem = error instanceof ApiClientError ? error.message : "Gemini couldn't be reached.";
    throw error;
  }
}

/** Fetches the model's clips ahead, one at a time, so "Play a model" starts at once. Failures wait for the click. */
export async function prefetchModels(lines: ModelLine[]): Promise<void> {
  for (const line of lines) {
    if (geminiMissing || Date.now() < limitedUntil) return;
    try { await modelClip(line); } catch { /* tried again when played */ }
  }
}

/** The model's line, once its clip is fetched (ahead, or on its first play). */
export async function modelWave(line: ModelLine): Promise<{ bars: number[]; secs: number } | null> {
  try {
    const clip = clipFor(keyOf(line));
    const bytes = await (await fetch(await clip)).arrayBuffer();
    const context = new OfflineAudioContext(1, 1, PCM_RATE);
    const data = (await context.decodeAudioData(bytes)).getChannelData(0);
    const sample = (k: number): number => data[k] ?? 0;
    return { bars: heights(envelope(sample, 0, data.length, BARS), loudLevel(sample, data.length)), secs: data.length / PCM_RATE };
  } catch {
    return null;
  }
}

/** Which voice read the model: Gemini, or the browser's, and why (no key, or what Gemini said). */
export type ModelVoice = { gemini: true; keyName: string | null } | { gemini: false; why: string };

const NO_KEY = "No Gemini key is set, so your browser's own voice reads the model. It is rougher.";

/** Reads the line as marked: Gemini's clip when it has one (a clip it already read still plays while it's limited). */
export async function playModel(line: ModelLine, onEnd: () => void): Promise<ModelVoice> {
  stop();
  let voice: ModelVoice = { gemini: false, why: NO_KEY };
  const known = cache.has(keyOf(line));
  if (!geminiMissing && (known || Date.now() >= limitedUntil)) {
    try {
      playUrl(await modelClip(line), onEnd);
      return { gemini: true, keyName: keyNames.get(keyOf(line)) ?? null };
    } catch { /* the browser's voice below */ }
  }
  if (!geminiMissing) voice = { gemini: false, why: `${lastProblem || "Gemini couldn't read this line just now."} Your browser's voice read it instead.` };
  if (!("speechSynthesis" in window)) { onEnd(); return voice; }
  speakPieces(line, onEnd);
  return voice;
}

export const stopVoices = stop;
