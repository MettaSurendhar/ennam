// One rehearsal run on the stage (REHEARSAL.md §7):
// idle → countdown 3·2·1 (recognition already starting) → live ⇄ paused → done.
// Listen follows the voice: during the run the stage only shows words said (gold) and where you
// are. Nothing turns red until the report, which judges the whole run after Stop (§8.1).
// Timer (the fallback) moves the highlight by the clock and never scores.
import { useEffect, useRef, useState } from "react";
import { api, ApiClientError } from "../api/client";
import { encodePcmWav } from "./clip";
import { createDeepgramListener } from "./deepgramListener";
import { vocabulary } from "./deepgramResults";
import { createGroqListener, type ClipStats } from "./groqListener";
import type { MatchOptions } from "./matcher";
import { leadPosition, RECOGNISER_LAG_MS, SyllableCounter } from "./follow";
import { createRecorder, type Recorder } from "./mic";
import { PLAN_WPM } from "./normalize";
import type { StagePainter } from "./paint";
import { joinPcm, reviewLive, reviewPass, type Reviewed } from "./review";
import { lineStartsOf } from "./script";
import { createListener, type Listener } from "./speech";
import { RunTracker } from "./tracker";
import type { MatchResult, Script, WordState } from "./types";

export type Mode = "listen" | "timer";
/**
 * Who turns speech into words (REHEARSAL.md §4): the browser's own service; "hybrid", the browser's
 * service on the stage (fast) while the run is recorded for Deepgram's careful pass (§4.3);
 * Deepgram's live streaming; or Groq's Whisper a clip at a time (trial, ?stt=groq).
 */
export type Engine = "browser" | "hybrid" | "deepgram" | "groq";
export type Phase = "idle" | "countdown" | "live" | "paused" | "done";
export type Hud = { secs: number; wpm: number | null; fillers: number };

const HUD_MS = 250;
const LOST_AFTER = 5;
const LOST_SHOW_MS = 3000;
const FILLER_SHOW_MS = 1300;
const COUNTDOWN: [string, number][] = [["3", 0], ["2", 1000], ["1", 2000], ["Go", 3000]];
const LIVE_AT_MS = 3600;
const END_QUIET_MS = 2000; // on the last line, this long with nothing new heard ends the run

/**
 * A finished listening run: the match, the review, the speaking time in seconds, and the recording
 * (Deepgram only) for "Play yours" in the report. The recording lives in memory only.
 */
export type ListenResult = Reviewed & { secs: number; audio: Int16Array | null };
// During the run, a word not heard yet stays white: missed words are shown in the report.
const liveStates = (states: WordState[]): WordState[] => states.map((s) => (s === "bad" ? "up" : s));

type Options = {
  script: Script;
  mode: Mode;
  engine: Engine;
  /** Hybrid only: "You are here" follows your syllables ahead of the recogniser (§7.1). */
  follow: boolean;
  terms: string[];
  painter: () => StagePainter | null;
  onListened: (result: ListenResult) => void;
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
    recording: null as { chunks: () => ArrayBuffer[]; discard: () => void } | null,
    lag: null as (() => number | null) | null,
    recorder: null as Recorder | null,
    // Following your voice: syllables heard, and where the recogniser last put you.
    syllables: null as SyllableCounter | null,
    anchorSyl: 0,
    cursor: 0,
    terms: [] as string[],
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
    lastTextAt: 0,
    sessions: 0,
    lineStarts: new Set<number>(),
    endFrom: 0, // once past this word (halfway into the last line), going quiet ends the run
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
  const matchOptions = (): MatchOptions => ({ lineStarts: run.current.lineStarts, soundAlike: true, swaps: true });
  const paint = (states: WordState[], pos: number, running: boolean): void => opts.current.painter()?.paint(liveStates(states), pos, running);
  // "You are here": the recogniser's position, moved on by the syllables heard since (§7.1). While
  // heard words can't be placed (you went back to re-read a line), it waits at your next new word.
  const cursorOf = (m: MatchResult): number => {
    const r = run.current;
    if (!r.syllables || m.lost > 0 || r.phase !== "live") return m.pos;
    return Math.max(m.pos, leadPosition(opts.current.script.words, m.pos, r.syllables.count - r.anchorSyl));
  };
  const follow = (): void => {
    const r = run.current;
    const m = r.match;
    if (!m) return;
    const cursor = cursorOf(m);
    if (cursor === r.cursor) return;
    r.cursor = cursor;
    paint(m.states, cursor, true);
  };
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
    // Pace from your first word, so a quiet start doesn't read as slow.
    const first = r.saidAt.reduce<number | null>((min, t) => (t !== undefined && (min === null || t < min) ? t : min), null);
    const speaking = first === null ? 0 : (clock() - first) / 1000;
    setHud({ secs, wpm: speaking >= 10 ? Math.min(400, Math.round((m?.spoken ?? 0) / (speaking / 60))) : null, fillers: m?.fillers.length ?? 0 });
    if (r.phase !== "live") return;
    // Halfway into the last line and quiet: the talk is over, even if a word or two wasn't heard.
    if (m !== null && m.pos > r.endFrom && performance.now() - r.lastTextAt >= END_QUIET_MS) {
      void finish();
      return;
    }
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
    const now = clock();
    m.states.forEach((s, i) => { if (s === "ok" && r.saidAt[i] === undefined) r.saidAt[i] = now; });
    // The recogniser's words are about RECOGNISER_LAG_MS behind your voice: syllables since then lead.
    if (r.syllables) r.anchorSyl = r.syllables.countAt(performance.now() - RECOGNISER_LAG_MS);
    r.cursor = cursorOf(m);
    paint(m.states, r.cursor, true);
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
    const final = r.tracker?.final() ?? r.match;
    const reviewed = final ? await review(final) : null;
    go("done");
    if (reviewed) opts.current.onListened({ ...reviewed, secs: reviewed.review.speechSecs ?? secs });
  }

  // With a recording (Deepgram), the careful pass judges the run; if it fails, the live words do.
  // Groq's words arrive a clip at a time, so their times can't show pauses or pace: not judged.
  async function review(live: MatchResult): Promise<Reviewed & { audio: Int16Array | null }> {
    const r = run.current;
    const { script, engine } = opts.current;
    const fromLive = (why: string): Reviewed & { audio: null } => ({ ...reviewLive(script, live, r.saidAt, engine !== "groq", why), audio: null });
    const chunks = r.recording?.chunks() ?? [];
    if (!chunks.length) return fromLive(engine === "deepgram" || engine === "hybrid" ? "no audio was recorded" : "the browser's listening keeps no recording, so the careful pass and modulation need Deepgram");
    try {
      const pcm = joinPcm(chunks);
      const { words } = await api.transcribeRun(new Blob([encodePcmWav(pcm)], { type: "audio/wav" }), r.terms);
      return words.length ? { ...reviewPass(script, words, pcm, matchOptions()), audio: pcm } : fromLive("the careful pass heard no words");
    } catch (error) {
      return fromLive(`the careful pass failed (${error instanceof ApiClientError ? error.message : "an error in the browser"})`);
    } finally {
      r.recording?.discard();
    }
  }

  const start = (): void => {
    const r = run.current;
    if (r.phase !== "idle") return;
    const { mode, script } = opts.current;
    r.finishing = false;
    r.finishWhenLive = false;
    r.listenedMs = 0;
    r.match = null;
    Object.assign(r, { clockStart: performance.now(), pausedTotal: 0, pausedSince: null, saidAt: [], lastTextAt: 0, sessions: 0 });
    r.lineStarts = lineStartsOf(script);
    const lines = script.segs[script.segs.length - 1]?.lines ?? [];
    const lastLine = lines[lines.length - 1]?.words ?? [];
    r.endFrom = lastLine.length ? lastLine[Math.floor(lastLine.length / 2)]! : script.words.length;
    setHeard("");
    setHud({ secs: 0, wpm: null, fillers: 0 });
    go("countdown");
    if (mode === "listen") {
      r.tracker = new RunTracker(script.words, () => void finish(), matchOptions());
      const handlers = {
        onText,
        onState: (state: "starting" | "listening" | "paused" | "stopped") => {
          if (state === "listening") run.current.sessions++;
          if (state === "starting") setStatus("Starting…");
          if (state === "listening" && run.current.phase === "live") setStatus("Listening");
        },
        onError: (_kind: string, message: string) => {
          clearTimers();
          run.current.recorder?.close();
          run.current.recorder = null;
          run.current.listener = null;
          setCount(null);
          go("idle");
          setStatus("Ready");
          opts.current.onFallback(message);
        },
      };
      r.clipStats = null;
      r.recording = null;
      r.lag = null;
      r.recorder = null;
      r.syllables = null;
      const engine = opts.current.engine;
      if (engine === "deepgram") {
        r.terms = vocabulary(script, opts.current.terms);
        const deepgram = createDeepgramListener({ terms: r.terms, ...handlers });
        r.listener = deepgram;
        r.recording = { chunks: deepgram.recording, discard: deepgram.discard };
        r.lag = deepgram.lag;
      } else if (engine === "groq") {
        const groq = createGroqListener({ terms: opts.current.terms, ...handlers });
        r.listener = groq;
        r.clipStats = groq.stats;
      } else if (engine === "hybrid") {
        // The stage follows the browser's quick guesses; the recording makes the report.
        const syllables = opts.current.follow ? new SyllableCounter() : null;
        r.syllables = syllables;
        const recorder = createRecorder(syllables ? (samples) => {
          const before = syllables.count;
          syllables.push(samples, performance.now());
          if (syllables.count !== before) follow();
        } : undefined);
        const browser = createListener({ lang: "en-IN", ...handlers });
        r.recorder = recorder;
        r.recording = { chunks: recorder.chunks, discard: recorder.discard };
        r.listener = {
          start: () => browser.start(),
          pause: () => { recorder.pause(); browser.pause(); },
          resume: () => { recorder.resume(); browser.resume(); },
          stop: async () => { recorder.close(); await browser.stop(); },
        };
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
      // Sounds during the countdown don't move the marker.
      run.current.anchorSyl = run.current.syllables?.count ?? 0;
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
    r.lastTextAt = performance.now();
    r.anchorSyl = r.syllables?.count ?? 0;
    r.listener?.resume();
    go("live");
    setStatus(opts.current.mode === "listen" ? "Listening" : "Timer");
  };

  const reset = (): void => {
    const r = run.current;
    clearTimers();
    void r.listener?.stop();
    r.recorder?.close();
    r.recording?.discard();
    Object.assign(r, { listener: null, clipStats: null, recording: null, recorder: null, syllables: null, anchorSyl: 0, cursor: 0, tracker: null, match: null, liveSince: null, lostSince: null, listenedMs: 0, finishing: false, finishWhenLive: false });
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
  /** For the ?debug=1 readout in hybrid: how many words "You are here" is ahead of the last word heard. */
  const lead = (): number => Math.max(0, run.current.cursor - (run.current.match?.pos ?? 0));
  /** For the ?debug=1 readout with Deepgram: how far the last word heard is behind your voice. */
  const lag = (): number | null => run.current.lag?.() ?? null;
  /** For the ?debug=1 readout with ?stt=groq: clips sent, still waiting, and the last round trip. */
  const clips = (): ClipStats | null => run.current.clipStats?.() ?? null;

  return { phase, count, status, hud, filler, heard, start, pause, resume, stop: () => void finish(), reset, peek, sessions, clips, lag, lead };
}
