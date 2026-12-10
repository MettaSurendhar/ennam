// One rehearsal run on the stage (REHEARSAL.md §7):
// idle → countdown 3·2·1 (recognition already starting) → live ⇄ paused → done.
// Listen follows the voice; Timer (the fallback) moves the highlight by the clock and never scores.
import { useEffect, useRef, useState } from "react";
import { deliveryMarks, judgeDelivery, type DeliveryMarks, type DeliveryResult } from "./delivery";
import { PLAN_WPM } from "./normalize";
import type { StagePainter } from "./paint";
import { lineStartsOf } from "./script";
import { createDeepgramListener } from "./deepgramListener";
import type { TimedWord } from "./deepgramResults";
import { createGroqListener, type ClipStats } from "./groqListener";
import { createListener, type Listener } from "./speech";
import { RunTracker } from "./tracker";
import type { MatchResult, Script, WordState } from "./types";
import { WordClock, type WordTimes } from "./wordTimes";

export type Mode = "listen" | "timer";
/**
 * Who turns speech into words (REHEARSAL.md §4): the browser's own service, Deepgram's live
 * streaming (with word times), or Groq's Whisper a clip at a time (trial, ?stt=groq).
 */
export type Engine = "browser" | "deepgram" | "groq";
export type Phase = "idle" | "countdown" | "live" | "paused" | "done";
export type Hud = { secs: number; wpm: number | null; fillers: number };

const HUD_MS = 250;
const LOST_AFTER = 5;
const LOST_SHOW_MS = 3000;
const FILLER_SHOW_MS = 1300;
const COUNTDOWN: [string, number][] = [["3", 0], ["2", 1000], ["1", 2000], ["Go", 3000]];
const LIVE_AT_MS = 3600;
const MOVED_ON_MS = 4000; // after this long without progress, words left on the line show red (§6.1)
const QUIET_MS = 1500; // …and only once the recogniser has gone quiet with nothing left unsettled

type Options = {
  script: Script;
  mode: Mode;
  engine: Engine;
  terms: string[];
  painter: () => StagePainter | null;
  onListened: (match: MatchResult, secs: number, delivery: DeliveryResult) => void;
  onTimed: (secs: number) => void;
  onFallback: (reason: string) => void;
};

export function useListen(options: Options) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [count, setCount] = useState<string | null>(null);
  const [status, setStatus] = useState("Ready");
  const [hud, setHud] = useState<Hud>({ secs: 0, wpm: null, fillers: 0 });
  const [filler, setFiller] = useState<string | null>(null);
  const [heard, setHeard] = useState("");

  // The latest props, read by timers and recognition callbacks without going stale.
  const opts = useRef(options);
  opts.current = options;

  const run = useRef({
    phase: "idle" as Phase,
    listener: null as Listener | null,
    clipStats: null as (() => ClipStats) | null,
    wordClock: null as WordClock | null,
    times: null as WordTimes | null,
    tracker: null as RunTracker | null,
    match: null as MatchResult | null,
    listenedMs: 0,
    liveSince: null as number | null,
    lostSince: null as number | null,
    timers: [] as ReturnType<typeof setTimeout>[],
    hudTimer: null as ReturnType<typeof setInterval> | null,
    fillerTimer: null as ReturnType<typeof setTimeout> | null,
    finishing: false,
    finishWhenLive: false,
    // Timing for the delivery checks: a clock from the countdown that stops while paused.
    clockStart: 0,
    pausedTotal: 0,
    pausedSince: null as number | null,
    saidAt: [] as (number | undefined)[],
    lastPos: 0,
    lastProgressAt: 0,
    lastTextAt: 0,
    unsettled: false,
    sessions: 0,
    marks: { pauses: [], slows: [] } as DeliveryMarks,
    lineStarts: new Set<number>(),
    lineEnd: [] as number[],
  });

  const go = (p: Phase): void => { run.current.phase = p; setPhase(p); };
  const secsNow = (): number => {
    const r = run.current;
    return (r.listenedMs + (r.liveSince !== null ? performance.now() - r.liveSince : 0)) / 1000;
  };
  const empty = (): WordState[] => new Array<WordState>(opts.current.script.words.length).fill("up");
  const clock = (): number => {
    const r = run.current;
    const now = performance.now();
    return now - r.clockStart - r.pausedTotal - (r.pausedSince !== null ? now - r.pausedSince : 0);
  };
  // Deepgram times each word in the audio. The browser's words are timed as they arrive.
  // Groq's words arrive a clip at a time, so their times can't show pauses or pace: not judged.
  const delivery = (states: WordState[]): DeliveryResult => {
    const r = run.current;
    const engine = opts.current.engine;
    if (engine === "deepgram") return judgeDelivery(r.marks, r.times?.saidAt ?? [], states, r.times?.endAt ?? []);
    return judgeDelivery(r.marks, engine === "groq" ? [] : r.saidAt, states);
  };
  const paint = (states: WordState[], pos: number, running: boolean): void => opts.current.painter()?.paint(states, pos, running);
  const clearTimers = (): void => {
    const r = run.current;
    r.timers.forEach(clearTimeout);
    r.timers = [];
    if (r.hudTimer) clearInterval(r.hudTimer);
    r.hudTimer = null;
    r.tracker?.cancel();
  };

  const tick = (): void => {
    const r = run.current;
    const { mode, script } = opts.current;
    const secs = secsNow();
    if (mode === "timer") {
      const pos = Math.min(script.words.length, Math.floor((secs * PLAN_WPM) / 60));
      paint(empty(), pos, true);
      setHud({ secs, wpm: null, fillers: 0 });
      if (pos >= script.words.length && r.phase === "live") void finish();
      return;
    }
    const m = r.match;
    setHud({ secs, wpm: secs >= 10 ? Math.min(400, Math.round((m?.spoken ?? 0) / (secs / 60))) : null, fillers: m?.fillers.length ?? 0 });
    if (r.phase !== "live") return;
    // Moved on from a line without finishing it: its remaining content words show red until said.
    const pos = m?.pos ?? 0;
    const now = performance.now();
    const quiet = !r.unsettled && now - r.lastTextAt >= QUIET_MS;
    const movedOn = m !== null && opts.current.engine !== "groq" && m.spoken > 0 && quiet && pos < script.words.length && !r.lineStarts.has(pos) && now - r.lastProgressAt >= MOVED_ON_MS;
    const pending = new Set<number>();
    if (movedOn) for (let i = pos; i <= (r.lineEnd[pos] ?? pos); i++) if (!script.words[i]!.small) pending.add(i);
    opts.current.painter()?.setPending(pending);
    const lost = (m?.lost ?? 0) >= LOST_AFTER;
    if (lost && r.lostSince === null) r.lostSince = performance.now();
    if (!lost) r.lostSince = null;
    setStatus(r.lostSince !== null && performance.now() - r.lostSince >= LOST_SHOW_MS ? "Didn't catch that. Keep going." : "Listening");
  };

  const onText = (text: string, finalText: string): void => {
    const r = run.current;
    if (!r.tracker) return;
    const before = r.match?.fillers.length ?? 0;
    const m = r.tracker.update(text, finalText);
    r.match = m;
    r.lastTextAt = performance.now();
    r.unsettled = text.trim() !== finalText.trim();
    const now = clock();
    m.states.forEach((s, i) => { if (s === "ok" && r.saidAt[i] === undefined) r.saidAt[i] = now; });
    if (m.pos !== r.lastPos) { r.lastPos = m.pos; r.lastProgressAt = performance.now(); }
    paint(m.states, m.pos, true);
    opts.current.painter()?.setDelivery(delivery(m.states));
    setHeard(text.trim().split(/\s+/).slice(-12).join(" "));
    if (m.fillers.length > before) {
      const word = m.fillers[m.fillers.length - 1] ?? "";
      const times = m.fillers.filter((f) => f === word).length;
      setFiller(`Filler: “${word}”${times > 1 ? ` ×${times}` : ""}`);
      if (r.fillerTimer) clearTimeout(r.fillerTimer);
      r.fillerTimer = setTimeout(() => setFiller(null), FILLER_SHOW_MS);
    }
  };

  async function finish(): Promise<void> {
    const r = run.current;
    // Finishing the last line before "Go" ends the run as soon as it goes live.
    if (r.phase === "countdown") { r.finishWhenLive = true; return; }
    if (r.finishing || (r.phase !== "live" && r.phase !== "paused")) return;
    r.finishing = true;
    r.tracker?.cancel();
    if (r.liveSince !== null) r.listenedMs += performance.now() - r.liveSince;
    r.liveSince = null;
    const secs = r.listenedMs / 1000;
    if (opts.current.mode === "timer") {
      clearTimers();
      go("done");
      opts.current.onTimed(secs);
      return;
    }
    setStatus("Scoring…");
    // The last final result can arrive after stop(); scoring must include it.
    await r.listener?.stop();
    clearTimers();
    go("done");
    const final = r.tracker?.final() ?? r.match;
    if (final) opts.current.onListened(final, secs, delivery(final.states));
  }

  const start = (): void => {
    const r = run.current;
    if (r.phase !== "idle") return;
    const { mode, script } = opts.current;
    r.finishing = false;
    r.finishWhenLive = false;
    r.listenedMs = 0;
    r.match = null;
    Object.assign(r, { clockStart: performance.now(), pausedTotal: 0, pausedSince: null, saidAt: [], lastPos: 0, lastProgressAt: performance.now(), lastTextAt: 0, unsettled: false, sessions: 0 });
    r.marks = deliveryMarks(script);
    r.lineStarts = lineStartsOf(script);
    r.lineEnd = [];
    for (const g of script.segs) for (const line of g.lines) for (const w of line.words) r.lineEnd[w] = line.words[line.words.length - 1] ?? w;
    setHeard("");
    setHud({ secs: 0, wpm: null, fillers: 0 });
    go("countdown");
    if (mode === "listen") {
      r.tracker = new RunTracker(script.words, () => void finish(), { lineStarts: r.lineStarts, soundAlike: true, swaps: true });
      const handlers = {
        onText,
        onState: (state: "starting" | "listening" | "paused" | "stopped") => {
          if (state === "listening") run.current.sessions++;
          if (state === "starting") setStatus("Starting…");
          if (state === "listening" && run.current.phase === "live") setStatus("Listening");
        },
        onError: (_kind: string, message: string) => {
          clearTimers();
          run.current.listener = null;
          setCount(null);
          go("idle");
          setStatus("Ready");
          opts.current.onFallback(message);
        },
      };
      r.clipStats = null;
      r.wordClock = null;
      r.times = null;
      const engine = opts.current.engine;
      if (engine === "deepgram") {
        const clock = new WordClock(script.words, { lineStarts: r.lineStarts, soundAlike: true, swaps: true });
        r.wordClock = clock;
        const onWords = (finals: TimedWord[]): void => {
          if (run.current.wordClock !== clock) return;
          run.current.times = clock.update(finals);
          const m = run.current.match;
          if (m) opts.current.painter()?.setDelivery(delivery(m.states));
        };
        r.listener = createDeepgramListener({ terms: opts.current.terms, onWords, ...handlers });
      } else if (engine === "groq") {
        const groq = createGroqListener({ terms: opts.current.terms, ...handlers });
        r.listener = groq;
        r.clipStats = groq.stats;
      } else {
        r.listener = createListener({ lang: "en-IN", ...handlers });
      }
      // Recognition starts with the countdown, so it is already listening at "Go".
      r.listener.start();
    }
    COUNTDOWN.forEach(([label, at]) => r.timers.push(setTimeout(() => setCount(label), at)));
    r.timers.push(setTimeout(() => {
      if (run.current.phase !== "countdown") return;
      setCount(null);
      run.current.liveSince = performance.now();
      go("live");
      setStatus(mode === "listen" ? "Listening" : "Timer");
      paint(run.current.match?.states ?? empty(), run.current.match?.pos ?? 0, true);
      run.current.hudTimer = setInterval(tick, HUD_MS);
      if (run.current.finishWhenLive) void finish();
    }, LIVE_AT_MS));
  };

  const pause = (): void => {
    const r = run.current;
    if (r.phase !== "live") return;
    if (r.liveSince !== null) r.listenedMs += performance.now() - r.liveSince;
    r.liveSince = null;
    r.pausedSince = performance.now();
    r.listener?.pause();
    go("paused");
    setStatus("Paused");
  };

  const resume = (): void => {
    const r = run.current;
    if (r.phase !== "paused") return;
    r.liveSince = performance.now();
    if (r.pausedSince !== null) r.pausedTotal += performance.now() - r.pausedSince;
    r.pausedSince = null;
    r.lastProgressAt = performance.now();
    r.listener?.resume();
    go("live");
    setStatus(opts.current.mode === "listen" ? "Listening" : "Timer");
  };

  const reset = (): void => {
    const r = run.current;
    clearTimers();
    void r.listener?.stop();
    Object.assign(r, { listener: null, clipStats: null, wordClock: null, times: null, tracker: null, match: null, liveSince: null, lostSince: null, listenedMs: 0, finishing: false, finishWhenLive: false });
    setCount(null);
    setFiller(null);
    setHeard("");
    setHud({ secs: 0, wpm: null, fillers: 0 });
    setStatus("Ready");
    go("idle");
    r.saidAt = [];
    opts.current.painter()?.reset();
  };

  useEffect(() => () => {
    const r = run.current;
    clearTimers();
    void r.listener?.stop();
    if (r.fillerTimer) clearTimeout(r.fillerTimer);
  }, []);

  const peek = (): MatchResult | null => run.current.match;
  /** For the ?debug=1 readout: how many recognition sessions this run used (words can fall in the gaps). */
  const sessions = (): number => run.current.sessions;
  /** For the ?debug=1 readout with ?stt=groq: clips sent, still waiting, and the last round trip. */
  const clips = (): ClipStats | null => run.current.clipStats?.() ?? null;

  return { phase, count, status, hud, filler, heard, start, pause, resume, stop: () => void finish(), reset, peek, sessions, clips };
}
