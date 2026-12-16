// While "Watch the demo" plays, the browser's mic, its speech recogniser and the listening services are
// stand-ins (voice.ts), and everything is put back when it ends. Nothing reaches a speech service.
import { ALWAYS_ON, API_BASE } from "../api/base";
import { useServer } from "../shell/server";
import { loadAnswers, replayer } from "./replay";
import { DemoRecognition, demoStream, recordedWords, stopSaying } from "./voice";

type Saved = { rec: unknown; webkit: unknown; gum: MediaDevices["getUserMedia"] | undefined; fetch: typeof fetch };
let saved: Saved | null = null;
const w = window as unknown as Record<string, unknown>;

const json = (body: unknown): Response => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });

/** What the front page says for its server, which may be asleep: the demo needs none of it. */
const HEALTH = { ok: true, llm: { configured: true }, stt: { groqConfigured: false, deepgramConfigured: true }, tts: { geminiConfigured: false } };

export async function installFakes(): Promise<void> {
  if (saved) return;
  const replay = ALWAYS_ON ? replayer(await loadAnswers()) : null;
  saved = { rec: w.SpeechRecognition, webkit: w.webkitSpeechRecognition, gum: navigator.mediaDevices?.getUserMedia, fetch: window.fetch };
  w.SpeechRecognition = DemoRecognition;
  w.webkitSpeechRecognition = DemoRecognition;
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.resolve(demoStream());
  const realFetch = saved.fetch;
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (replay) {
      const canned = replay(init?.method ?? "GET", url.slice(API_BASE.length));
      if (canned) return canned;
      if (url.endsWith("/api/health")) return Promise.resolve(json(HEALTH));
      // With the server asleep, the browser's own voice reads the lines.
      if (url.endsWith("/api/tts/line") && !useServer.getState().awake) return Promise.resolve(new Response("{}", { status: 503 }));
    }
    // The browser listens (no Groq for the brief); the run is "recorded" for the careful pass.
    if (url.endsWith("/api/health")) {
      return realFetch(input, init).then((r) => r.json()).then((h: { stt?: object }) => json({ ...h, stt: { ...h.stt, groqConfigured: false, deepgramConfigured: true } }));
    }
    if (url.endsWith("/api/stt/deepgram/transcribe")) return Promise.resolve(json({ words: recordedWords() }));
    return realFetch(input, init);
  };
}

export function removeFakes(): void {
  if (!saved) return;
  stopSaying();
  w.SpeechRecognition = saved.rec;
  w.webkitSpeechRecognition = saved.webkit;
  if (navigator.mediaDevices && saved.gum) navigator.mediaDevices.getUserMedia = saved.gum;
  window.fetch = saved.fetch;
  saved = null;
}

export const fakesOn = (): boolean => saved !== null;
