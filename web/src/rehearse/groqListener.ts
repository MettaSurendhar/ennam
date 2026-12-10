// Listening through Groq's Whisper (trial, REHEARSAL.md §4.1). Same contract as the browser listener:
// text events only. Clips go to our server, which relays them to Groq; nothing is stored or logged.
import { api, ApiClientError } from "../api/client";
import { ClipCutter, downsample, encodeWav } from "./clip";
import { LISTEN_MESSAGES, type ListenError, type Listener, type ListenState } from "./speech";

export const GROQ_KEY_MESSAGE = "No Groq key is set on the server. Use the browser's listening (remove ?stt=groq) or the timer.";
const STOP_WAIT_MS = 6000;
const MAX_FAILURES = 3;

export type ClipStats = { clips: number; waiting: number; lastMs: number | null };

export function createGroqListener(opts: {
  terms: string[];
  onText: (text: string, finalText: string) => void;
  onState: (state: ListenState) => void;
  onError: (kind: ListenError, message: string) => void;
}): Listener & { stats(): ClipStats } {
  let stream: MediaStream | null = null;
  let context: AudioContext | null = null;
  let node: ScriptProcessorNode | null = null;
  let capturing = false;
  let failed = false;
  let failures = 0;
  let sent = 0;
  let committed = 0;
  let lastMs: number | null = null;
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
    while (results.has(committed)) {
      const text = results.get(committed) ?? "";
      results.delete(committed);
      committed++;
      if (text) { base = base ? `${base} ${text}` : text; changed = true; }
    }
    if (changed) opts.onText(base, base);
  };

  const send = (clip: Float32Array): void => {
    const seq = sent++;
    const began = performance.now();
    const job = api.transcribeClip(new Blob([encodeWav(clip)], { type: "audio/wav" }), terms)
      .then(({ text }) => { failures = 0; lastMs = Math.round(performance.now() - began); results.set(seq, text.trim()); })
      .catch((error: unknown) => {
        results.set(seq, "");
        if (error instanceof ApiClientError && error.code === "KEY_NOT_SET") fail("other", GROQ_KEY_MESSAGE);
        else if (++failures >= MAX_FAILURES) fail("network", LISTEN_MESSAGES.network);
      })
      .finally(() => { inFlight.delete(job); commit(); });
    inFlight.add(job);
  };

  const cutter = new ClipCutter(send);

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
          fail(name === "NotAllowedError" ? "blocked" : name === "NotFoundError" ? "no-mic" : "other",
            LISTEN_MESSAGES[name === "NotAllowedError" ? "blocked" : name === "NotFoundError" ? "no-mic" : "other"]);
          return;
        }
        context = new AudioContext();
        const source = context.createMediaStreamSource(stream);
        // ScriptProcessorNode is deprecated but needs no separate worklet file; fine for a trial.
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
      release();
      const wait = Promise.all([...inFlight]);
      await Promise.race([wait, new Promise((resolve) => setTimeout(resolve, STOP_WAIT_MS))]);
      opts.onState("stopped");
    },
    stats: () => ({ clips: sent, waiting: inFlight.size, lastMs }),
  };
}
