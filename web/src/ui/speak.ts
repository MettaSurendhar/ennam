import { create } from "zustand";
import { api, ApiClientError, type VoiceUse } from "../api/client";
import { voiceLines, type VoiceLine } from "./voiceLines";

// "Hear it" on the Draft and Flow (the developer's request, 11 Dec): the same human-sounding model voice as
// the report's "Play a model" (Gemini TTS through /api/tts/line), read line by line with the marks; the
// browser's own voice (en-IN at 0.95, REHEARSAL.md §8) when there's no Gemini key, or Gemini is busy.
// One thing plays at a time; its button pauses and resumes it. Never used while Ennam is listening.

export const canSpeak = (): boolean => typeof window !== "undefined" && ("speechSynthesis" in window || "Audio" in window);

type SpeechState = { playing: string | null; paused: boolean; loading: boolean };
export const useSpeech = create<SpeechState>(() => ({ playing: null, paused: false, loading: false }));

// After Gemini says no key, or its limit, the browser's voice reads for a while instead of asking again.
const LIMIT_PAUSE_MS = 60_000;
/** The browser's voice: give up if it hasn't started by now, or runs well past the line (about 1.5 words a second, slow). */
const SAY_START_MS = 3000;
const SAY_WORDS_PER_SEC = 1.5;
let geminiOffUntil = 0;
const clips = new Map<string, Promise<string>>();

type Run = { key: string; stopped: boolean; audio: HTMLAudioElement | null; browser: boolean };
let run: Run | null = null;

const done = (r: Run): void => {
  if (run !== r) return;
  run = null;
  useSpeech.setState({ playing: null, paused: false, loading: false });
};

function clipFor(line: VoiceLine, use: VoiceUse): Promise<string> {
  const key = `${line.text}|${line.slow.join("|")}`;
  let clip = clips.get(key);
  if (!clip) {
    clip = api.modelLine(line.text, line.slow, use).then(({ audio }) => URL.createObjectURL(audio));
    clips.set(key, clip);
    clip.catch((error: unknown) => {
      clips.delete(key);
      if (error instanceof ApiClientError && error.code === "KEY_NOT_SET") geminiOffUntil = Number.POSITIVE_INFINITY;
      else geminiOffUntil = Date.now() + LIMIT_PAUSE_MS;
    });
  }
  return clip;
}

function playClip(r: Run, url: string): Promise<void> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    r.audio = audio;
    audio.onended = () => resolve();
    audio.onerror = () => resolve();
    void audio.play().catch(() => resolve());
  });
}

function browserSay(r: Run, lines: VoiceLine[]): void {
  if (!("speechSynthesis" in window)) { done(r); return; }
  const synth = window.speechSynthesis;
  synth.cancel();
  r.browser = true;
  const voice = synth.getVoices().find((v) => v.lang === "en-IN") ?? null;
  const utterance = new SpeechSynthesisUtterance(lines.map((l) => l.plain).join(" "));
  if (voice) utterance.voice = voice;
  utterance.lang = "en-IN";
  utterance.rate = 0.95;
  // Some browsers (Linux with no voices, a stuck queue) never start or never end an utterance: Hear mustn't stay
  // on Stop. Not started in 3 s, or running far past the line's length (paused time not counted), it gives up.
  const words = utterance.text.split(/\s+/).length;
  let started = false;
  let playedMs = 0;
  const watch = window.setInterval(() => {
    if (run !== r) { window.clearInterval(watch); return; }
    if (!useSpeech.getState().paused) playedMs += 500;
    if ((!started && playedMs >= SAY_START_MS) || playedMs >= SAY_START_MS + (words / SAY_WORDS_PER_SEC) * 1000) {
      window.clearInterval(watch);
      synth.cancel();
      done(r);
    }
  }, 500);
  utterance.onstart = () => { started = true; };
  utterance.onend = () => { window.clearInterval(watch); done(r); };
  utterance.onerror = utterance.onend;
  useSpeech.setState({ loading: false });
  synth.speak(utterance);
}

/** Reads the lines with Gemini, fetching the next while one plays; the rest go to the browser's voice if it fails. */
async function read(r: Run, lines: VoiceLine[], use: VoiceUse): Promise<void> {
  for (let k = 0; k < lines.length; k += 1) {
    if (r.stopped) return;
    if (Date.now() < geminiOffUntil) { browserSay(r, lines.slice(k)); return; }
    let url: string;
    try {
      useSpeech.setState({ loading: true });
      url = await clipFor(lines[k]!, use);
    } catch {
      if (!r.stopped) browserSay(r, lines.slice(k));
      return;
    }
    if (r.stopped) return;
    useSpeech.setState({ loading: false });
    if (lines[k + 1]) clipFor(lines[k + 1]!, use).catch(() => undefined);
    await playClip(r, url);
  }
  done(r);
}

/** Reads a marked text (a part, the whole talk, or missed words) under `key`, with that use's Gemini keys. */
export function speak(marked: string, key: string = marked, use: VoiceUse = "part"): void {
  if (!canSpeak()) return;
  stopSpeaking();
  const r: Run = { key, stopped: false, audio: null, browser: false };
  run = r;
  useSpeech.setState({ playing: key, paused: false, loading: true });
  void read(r, voiceLines(marked), use);
}

/** Play `text` under `key`; the same key again pauses, then resumes. Another key starts over. */
export function toggleSpeak(key: string, text: string, use: VoiceUse = "part"): void {
  if (!canSpeak()) return;
  const { playing, paused } = useSpeech.getState();
  if (playing !== key || !run) {
    speak(text, key, use);
    return;
  }
  if (run.browser) {
    if (paused) window.speechSynthesis.resume(); else window.speechSynthesis.pause();
  } else if (run.audio) {
    if (paused) void run.audio.play(); else run.audio.pause();
  }
  useSpeech.setState({ paused: !paused });
}

export function stopSpeaking(): void {
  if (run) {
    run.stopped = true;
    run.audio?.pause();
  }
  run = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  useSpeech.setState({ playing: null, paused: false, loading: false });
}
