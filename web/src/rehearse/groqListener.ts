// Listening through Groq's Whisper (REHEARSAL.md §4.1). Same contract as the browser listener:
// text events only. Clips go to our server, which relays them to Groq; nothing is stored or logged.
import { api, ApiClientError } from "../api/client";
import { ClipCutter, downsample, encodeWav } from "./clip";
import { LISTEN_MESSAGES, type ListenError, type Listener, type ListenState } from "./speech";

export const GROQ_KEY_MESSAGE = "No Groq key is set on the server, so Ennam is using the browser's listening.";
const STOP_WAIT_MS = 6000;
const MAX_FAILURES = 3;
// Groq's free tier allows 20 requests a minute for this model, so clips leave at most every 3.4 s.
// Clips ready sooner wait and go together.
export const MIN_GAP_MS = 3400;
const RETRY_MS = 3000;
const DEFAULT_MS_PER_WORD = 300; // speech time per word until enough of your own words are heard
const MIN_WORDS_FOR_PACE = 10;

export type ClipStats = { clips: number; waiting: number; lastMs: number | null };
/** Speech not yet back from Groq, and your speaking time per word: how far ahead you probably are. */
export type Estimate = { aheadMs: number; msPerWord: number };

type Clip = { samples: Float32Array; voicedMs: number; retried: boolean };

const joinClips = (clips: Clip[]): Clip => {
  const samples = new Float32Array(clips.reduce((n, c) => n + c.samples.length, 0));
  let at = 0;
  for (const c of clips) { samples.set(c.samples, at); at += c.samples.length; }
  return { samples, voicedMs: clips.reduce((n, c) => n + c.voicedMs, 0), retried: clips.some((c) => c.retried) };
};

const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length;

export function createGroqListener(opts: {
  terms: string[];
  onText: (text: string, finalText: string) => void;
  onState: (state: ListenState) => void;
  onError: (kind: ListenError, message: string) => void;
}): Listener & { stats(): ClipStats; estimate(): Estimate } {
  let stream: MediaStream | null = null;
  let context: AudioContext | null = null;
  let node: ScriptProcessorNode | null = null;
  let capturing = false;
  let failed = false;
  let failures = 0;
  let sent = 0;
  let committed = 0;
  let lastMs: number | null = null;
  let lastSendAt = -Infinity;
  let sendTimer: ReturnType<typeof setTimeout> | null = null;
  let queue: Clip[] = [];
  let confirmedVoicedMs = 0;
  let confirmedWords = 0;
  const results = new Map<number, { text: string; voicedMs: number }>();
  const inFlight = new Set<Promise<void>>();
  let base = "";
  const terms = opts.terms.join(", ").slice(0, 500);

  const fail = (kind: ListenError, message: string): void => {
    if (failed) return;
    failed = true;
    capturing = false;
    opts.onError(kind, message);
  };

  // Clips can come back out of order; text is committed in the order it was spoken.
  const commit = (): void => {
    let changed = false;
    for (let r = results.get(committed); r !== undefined; r = results.get(committed)) {
      results.delete(committed);
      committed++;
      confirmedVoicedMs += r.voicedMs;
      confirmedWords += wordCount(r.text);
      if (r.text) { base = base ? `${base} ${r.text}` : r.text; changed = true; }
    }
    if (changed) opts.onText(base, base);
  };

  const post = (clip: Clip, seq = sent++): void => {
    const began = performance.now();
    lastSendAt = began;
    const job = api.transcribeClip(new Blob([encodeWav(clip.samples)], { type: "audio/wav" }), terms)
      .then(({ text }) => {
        failures = 0;
        lastMs = Math.round(performance.now() - began);
        results.set(seq, { text: text.trim(), voicedMs: clip.voicedMs });
      })
      .catch((error: unknown) => {
        const code = error instanceof ApiClientError ? error.code : "";
        if (code === "RATE_LIMITED" && !clip.retried) {
          // Try once more after a pause, in the same place: later clips wait for it.
          setTimeout(() => {
            if (!failed) { post({ ...clip, retried: true }, seq); return; }
            results.set(seq, { text: "", voicedMs: clip.voicedMs });
            commit();
          }, RETRY_MS);
          return;
        }
        results.set(seq, { text: "", voicedMs: clip.voicedMs });
        if (code === "KEY_NOT_SET") fail("other", GROQ_KEY_MESSAGE);
        else if (++failures >= MAX_FAILURES) fail("network", LISTEN_MESSAGES.network);
      })
      .finally(() => { inFlight.delete(job); commit(); });
    inFlight.add(job);
  };

  const flushQueue = (): void => {
    if (sendTimer !== null) clearTimeout(sendTimer);
    sendTimer = null;
    if (!queue.length || failed) return;
    const clip = joinClips(queue);
    queue = [];
    post(clip);
  };

  function schedule(): void {
    if (sendTimer !== null || !queue.length) return;
    const wait = Math.max(0, lastSendAt + MIN_GAP_MS - performance.now());
    sendTimer = setTimeout(flushQueue, wait);
  }

  const cutter = new ClipCutter((samples, voicedMs) => { queue.push({ samples, voicedMs, retried: false }); schedule(); });

  const release = (): void => {
    node?.disconnect();
    stream?.getTracks().forEach((t) => t.stop());
    void context?.close();
    node = null;
    stream = null;
    context = null;
  };

  return {
    start() {
      opts.onState("starting");
      void (async () => {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        } catch (error) {
          const name = error instanceof DOMException ? error.name : "";
          const kind: ListenError = name === "NotAllowedError" ? "blocked" : name === "NotFoundError" ? "no-mic" : "other";
          fail(kind, LISTEN_MESSAGES[kind]);
          return;
        }
        context = new AudioContext();
        const source = context.createMediaStreamSource(stream);
        // ScriptProcessorNode is deprecated but needs no separate worklet file.
        node = context.createScriptProcessor(4096, 1, 1);
        const rate = context.sampleRate;
        node.onaudioprocess = (event) => { if (capturing) cutter.push(downsample(event.inputBuffer.getChannelData(0), rate)); };
        source.connect(node);
        node.connect(context.destination);
        capturing = true;
        opts.onState("listening");
      })();
    },
    pause() {
      capturing = false;
      cutter.flush();
      opts.onState("paused");
    },
    resume() {
      if (failed) return;
      capturing = true;
      opts.onState("listening");
    },
    async stop() {
      capturing = false;
      cutter.flush();
      flushQueue();
      release();
      await Promise.race([Promise.all([...inFlight]), new Promise((resolve) => setTimeout(resolve, STOP_WAIT_MS))]);
      opts.onState("stopped");
    },
    stats: () => ({ clips: sent, waiting: inFlight.size + queue.length, lastMs }),
    estimate: () => ({
      aheadMs: Math.max(0, cutter.voicedMs - cutter.droppedVoicedMs - confirmedVoicedMs),
      msPerWord: confirmedWords >= MIN_WORDS_FOR_PACE ? Math.min(600, Math.max(150, confirmedVoicedMs / confirmedWords)) : DEFAULT_MS_PER_WORD,
    }),
  };
}
