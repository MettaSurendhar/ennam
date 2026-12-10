// Listening through Groq's Whisper (REHEARSAL.md §4.1). Same contract as the browser listener:
// text events only. Clips go to our server, which relays them to Groq; nothing is stored or logged.
import { api, ApiClientError } from "../api/client";
import { ClipCutter, encodeWav } from "./clip";
import { MicError, openMic, type Mic } from "./mic";
import { LISTEN_MESSAGES, type ListenError, type Listener, type ListenState } from "./speech";

export const GROQ_KEY_MESSAGE = "No Groq key is set on the server, so Ennam is using the browser's listening.";
const STOP_WAIT_MS = 6000;
const MAX_FAILURES = 3;
// Groq's free tier allows 20 requests a minute for this model, so clips leave at most every 3.4 s.
// Clips ready sooner wait and go together.
export const MIN_GAP_MS = 3400;
const RETRY_MS = 3000;

export type ClipStats = { clips: number; waiting: number; lastMs: number | null };

type Clip = { samples: Float32Array; retried: boolean };

const joinClips = (clips: Clip[]): Clip => {
  const samples = new Float32Array(clips.reduce((n, c) => n + c.samples.length, 0));
  let at = 0;
  for (const c of clips) { samples.set(c.samples, at); at += c.samples.length; }
  return { samples, retried: clips.some((c) => c.retried) };
};

export function createGroqListener(opts: {
  terms: string[];
  onText: (text: string, finalText: string) => void;
  onState: (state: ListenState) => void;
  onError: (kind: ListenError, message: string) => void;
}): Listener & { stats(): ClipStats } {
  let mic: Mic | null = null;
  let capturing = false;
  let failed = false;
  let failures = 0;
  let sent = 0;
  let committed = 0;
  let lastMs: number | null = null;
  let lastSendAt = -Infinity;
  let sendTimer: ReturnType<typeof setTimeout> | null = null;
  let queue: Clip[] = [];
  const results = new Map<number, string>();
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
    for (let text = results.get(committed); text !== undefined; text = results.get(committed)) {
      results.delete(committed);
      committed++;
      if (text) { base = base ? `${base} ${text}` : text; changed = true; }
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
        results.set(seq, text.trim());
      })
      .catch((error: unknown) => {
        const code = error instanceof ApiClientError ? error.code : "";
        if (code === "RATE_LIMITED" && !clip.retried) {
          // Try once more after a pause, in the same place: later clips wait for it.
          setTimeout(() => {
            if (!failed) { post({ ...clip, retried: true }, seq); return; }
            results.set(seq, "");
            commit();
          }, RETRY_MS);
          return;
        }
        results.set(seq, "");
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

  const cutter = new ClipCutter((samples) => { queue.push({ samples, retried: false }); schedule(); });

  const release = (): void => {
    mic?.close();
    mic = null;
  };

  return {
    start() {
      opts.onState("starting");
      void (async () => {
        try {
          mic = await openMic((samples) => { if (capturing) cutter.push(samples); });
        } catch (error) {
          const kind = error instanceof MicError ? error.kind : "other";
          fail(kind, LISTEN_MESSAGES[kind]);
          return;
        }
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
  };
}
