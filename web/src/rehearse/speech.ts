// Listening in the browser (docs/REHEARSAL.md §4). The audio goes to the browser's own speech
// service; Ennam receives text events only, and keeps nothing.
import { collectHeard } from "./heard";
import type { RecognitionResult } from "./types";

export type ListenError = "blocked" | "no-mic" | "network" | "unsupported" | "other";
export type ListenState = "starting" | "listening" | "paused" | "stopped";
export type Listener = { start(): void; pause(): void; resume(): void; stop(): Promise<void> };

export const LISTEN_MESSAGES: Record<ListenError, string> = {
  blocked: "The microphone is blocked. Allow it in the address bar, or rehearse with Auto-scroll.",
  "no-mic": "No microphone found. Plug one in, or rehearse with Auto-scroll.",
  network: "Listening needs the internet. Rehearse with Auto-scroll for now.",
  unsupported: "This browser can't listen. Use Chrome or Edge, or rehearse with Auto-scroll.",
  other: "Listening stopped. Try again, or rehearse with Auto-scroll.",
};

type ResultList = ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
export type RecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  lang: string;
  /** On-device only (Web Speech API; where the browser has it). */
  processLocally?: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onresult: ((event: { results: ResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
export type RecognitionCtor = new () => RecognitionLike;

const RESTART_MS = 250;
const RETRY_MS = 500;
const WATCHDOG_MS = 10_000;
const STOP_WAIT_MS = 1_500;

export function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const isListenSupported = (): boolean => recognitionCtor() !== null;

const join = (a: string, b: string): string => [a, b].filter(Boolean).join(" ");

/** On another tab or app the browser may cut the recogniser off. That isn't the speaker stopping: the run goes on. */
const hidden = (): boolean => typeof document !== "undefined" && document.visibilityState === "hidden";
function whenVisible(run: () => void): void {
  const back = (): void => { if (hidden()) return; document.removeEventListener("visibilitychange", back); run(); };
  document.addEventListener("visibilitychange", back);
}

function errorKind(code: string): ListenError | null {
  if (code === "no-speech" || code === "aborted") return null;
  if (code === "not-allowed" || code === "service-not-allowed") return "blocked";
  if (code === "audio-capture") return "no-mic";
  if (code === "network") return "network";
  return "other";
}

export function createListener(opts: {
  lang: string;
  onText: (text: string, finalText: string) => void;
  onState: (state: ListenState) => void;
  onError: (kind: ListenError, message: string) => void;
  Recognition?: RecognitionCtor | null;
  cumulative?: boolean;
  /** Recognise on the device (the ?local=1 trial). */
  local?: boolean;
}): Listener {
  const Ctor = opts.Recognition === undefined ? recognitionCtor() : opts.Recognition;
  const cumulative = opts.cumulative ?? /Android/i.test(navigator.userAgent);
  let rec: RecognitionLike | null = null;
  let wanted: "listening" | "paused" | "stopped" = "stopped";
  let active = false;
  let pending = false;
  let retried = false;
  let base = "";
  let session: RecognitionResult[] = [];
  let restartTimer: number | null = null;
  let watchdog: number | null = null;
  let stopWaiters: (() => void)[] = [];

  const clearRestart = (): void => { if (restartTimer !== null) clearTimeout(restartTimer); restartTimer = null; };
  const clearWatchdog = (): void => { if (watchdog !== null) clearTimeout(watchdog); watchdog = null; };
  const armWatchdog = (): void => {
    clearWatchdog();
    watchdog = setTimeout(() => { if (active && wanted === "listening") rec?.abort(); }, WATCHDOG_MS);
  };
  const settleStop = (): void => { const waiters = stopWaiters; stopWaiters = []; waiters.forEach((resolve) => resolve()); };
  const emit = (): void => {
    const text = collectHeard(session, { cumulative });
    const finals = collectHeard(session.filter((r) => r.isFinal), { cumulative });
    opts.onText(join(base, text), join(base, finals));
  };

  const build = (): RecognitionLike | null => {
    if (!Ctor) return null;
    const r = new Ctor();
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.lang = opts.lang;
    if (opts.local) r.processLocally = true;
    r.onstart = () => {
      pending = false;
      active = true;
      retried = false;
      session = [];
      if (wanted === "listening") opts.onState("listening");
      armWatchdog();
    };
    r.onresult = (event) => {
      session = Array.from(event.results, (result) => ({ transcript: String(result[0]?.transcript ?? ""), isFinal: result.isFinal }));
      armWatchdog();
      emit();
    };
    r.onerror = (event) => {
      const kind = errorKind(event.error);
      // Hidden, only a blocked mic ends the run; anything else, the recogniser restarts (now, or when the tab is back).
      if (!kind || (hidden() && kind !== "blocked")) return;
      wanted = "stopped";
      clearRestart();
      opts.onError(kind, LISTEN_MESSAGES[kind]);
    };
    r.onend = () => {
      active = false;
      pending = false;
      clearWatchdog();
      // Commit this session exactly once: the finals plus the last interim, which the browser drops at the end.
      const committed = collectHeard(session, { cumulative });
      session = [];
      if (committed) {
        base = join(base, committed);
        opts.onText(base, base);
      }
      if (wanted === "listening") {
        clearRestart();
        restartTimer = setTimeout(begin, RESTART_MS);
        return;
      }
      opts.onState(wanted === "paused" ? "paused" : "stopped");
      settleStop();
    };
    return r;
  };

  function begin(): void {
    restartTimer = null;
    if (active || pending || wanted !== "listening") return;
    rec = rec ?? build();
    if (!rec) {
      wanted = "stopped";
      opts.onError("unsupported", LISTEN_MESSAGES.unsupported);
      return;
    }
    pending = true;
    try {
      rec.start();
    } catch {
      pending = false;
      if (hidden()) { whenVisible(begin); return; }
      if (retried) {
        wanted = "stopped";
        opts.onError("other", LISTEN_MESSAGES.other);
        return;
      }
      retried = true;
      restartTimer = setTimeout(begin, RETRY_MS);
    }
  }

  return {
    start() {
      base = "";
      session = [];
      wanted = "listening";
      opts.onState("starting");
      begin();
    },
    pause() {
      wanted = "paused";
      clearRestart();
      if (active || pending) rec?.stop();
      else opts.onState("paused");
    },
    resume() {
      if (wanted === "listening") return;
      wanted = "listening";
      opts.onState("starting");
      begin();
    },
    stop() {
      wanted = "stopped";
      clearRestart();
      if (!active && !pending) {
        opts.onState("stopped");
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        stopWaiters.push(resolve);
        setTimeout(settleStop, STOP_WAIT_MS);
        rec?.stop();
      });
    },
  };
}
