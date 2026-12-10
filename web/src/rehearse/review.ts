// The review of a finished run (REHEARSAL.md §8.1). Pure: no DOM, no network.
// With Deepgram, the run's recording is transcribed once more after Stop (the careful pass): every
// word then has its time in the audio, and the audio itself shows which bold words were stressed.
// Without it (the browser's listening, or the pass failed), the live words and their arrival times
// are used, and stress isn't judged.
import { deliveryMarks, judgeDelivery, type DeliveryResult, type Judged } from "./delivery";
import type { TimedWord } from "./deepgramResults";
import { matchHeard, type MatchOptions } from "./matcher";
import { heardTokens } from "./normalize";
import type { MatchResult, Script, WordState } from "./types";
import { WordClock, type WordTimes } from "./wordTimes";

export const STRESS_DB = 2; // a stressed word: at least this much louder than its line's other words
const MIN_COMPARE_WORDS = 3;
const MIN_PACE_WORDS = 5;
const PCM_RATE = 16_000;

export type StressMark = { start: number; end: number };
export type StressResult = { mark: StressMark; status: Judged; db: number | null };
export type PartPace = { segmentId: string; wpm: number | null };
export type RunReview = {
  /** "pass": from the careful pass on the recording; "live": from what was heard during the run. */
  source: "pass" | "live";
  times: WordTimes;
  /** null when stress can't be judged (no recording). */
  stress: StressResult[] | null;
  pace: PartPace[];
  /** Speaking time, from the first word heard to the last; null when too little was heard. */
  speechSecs: number | null;
  /** The pass's words, to show what was heard in place of missed ones. Memory only, never saved. */
  heard: TimedWord[];
};
export type Reviewed = { match: MatchResult; delivery: DeliveryResult; review: RunReview };

/** Bold words, grouped into phrases within a part. */
export function stressMarks(script: Script): StressMark[] {
  const marks: StressMark[] = [];
  const words = script.words;
  for (let i = 0; i < words.length; i++) {
    if (!words[i]!.stress) continue;
    let j = i;
    while (j + 1 < words.length && words[j + 1]!.stress && words[j + 1]!.seg === words[i]!.seg) j++;
    marks.push({ start: i, end: j });
    i = j;
  }
  return marks;
}

/** Loudness of a stretch of 16 kHz PCM, in dB (relative). */
export function levelDb(pcm: Int16Array, startMs: number, endMs: number): number | null {
  const a = Math.max(0, Math.floor((startMs * PCM_RATE) / 1000));
  const b = Math.min(pcm.length, Math.ceil((endMs * PCM_RATE) / 1000));
  if (b - a < PCM_RATE / 100) return null; // under 10 ms
  let sum = 0;
  for (let k = a; k < b; k++) sum += (pcm[k]! / 32768) ** 2;
  const rms = Math.sqrt(sum / (b - a));
  return rms > 0 ? 20 * Math.log10(rms) : null;
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Each bold phrase against the other words on its line: louder by STRESS_DB or more is "held". */
export function judgeStress(script: Script, times: WordTimes, states: WordState[], pcm: Int16Array): StressResult[] {
  const level = (i: number): number | null => {
    const a = times.saidAt[i];
    const b = times.endAt[i];
    return states[i] === "ok" && a !== undefined && b !== undefined ? levelDb(pcm, a, b) : null;
  };
  const lineOf = new Map<number, number[]>();
  for (const g of script.segs) for (const line of g.lines) for (const w of line.words) lineOf.set(w, line.words);
  return stressMarks(script).map((mark) => {
    const open = { mark, status: "open" as Judged, db: null };
    const own: number[] = [];
    for (let i = mark.start; i <= mark.end; i++) {
      const l = level(i);
      if (l === null) return open;
      own.push(l);
    }
    const others = (lineOf.get(mark.start) ?? []).filter((i) => !script.words[i]!.stress).flatMap((i) => {
      const l = level(i);
      return l === null ? [] : [l];
    });
    if (others.length < MIN_COMPARE_WORDS) return open;
    const db = own.reduce((x, y) => x + y, 0) / own.length - median(others);
    return { mark, status: db >= STRESS_DB ? "held" : "rushed", db: Math.round(db * 10) / 10 };
  });
}

/** Words a minute in each part, from the times of the words said in it. */
export function partPace(script: Script, times: WordTimes, states: WordState[]): PartPace[] {
  return script.segs.map((g) => {
    const said: number[] = [];
    for (let i = g.start; i < g.end; i++) {
      const t = times.saidAt[i];
      if (states[i] === "ok" && t !== undefined) said.push(t);
    }
    if (said.length < MIN_PACE_WORDS) return { segmentId: g.segmentId, wpm: null };
    const span = Math.max(...said) - Math.min(...said);
    return { segmentId: g.segmentId, wpm: span > 0 ? Math.round(((said.length - 1) * 60000) / span) : null };
  });
}

/** From the first word said to the end of the last, in seconds. */
export function speechSecs(times: WordTimes): number | null {
  const starts = times.saidAt.filter((t): t is number => t !== undefined);
  if (starts.length < 2) return null;
  const ends = times.saidAt.map((t, i) => times.endAt[i] ?? t).filter((t): t is number => t !== undefined);
  return (Math.max(...ends) - Math.min(...starts)) / 1000;
}

/** What was heard between the words said either side of a missed stretch (script words a..b). */
export function heardInstead(times: WordTimes, states: WordState[], heard: TimedWord[], a: number, b: number): string {
  let before = a - 1;
  while (before >= 0 && (states[before] !== "ok" || times.saidAt[before] === undefined)) before--;
  let after = b + 1;
  while (after < states.length && (states[after] !== "ok" || times.saidAt[after] === undefined)) after++;
  const from = before >= 0 ? times.endAt[before] ?? times.saidAt[before]! : -Infinity;
  const to = after < states.length ? times.saidAt[after]! : Infinity;
  return heard.filter((w) => w.startMs >= from && w.endMs <= to).map((w) => w.word).join(" ");
}

/** The careful pass: match the recording's words, time every script word, and judge delivery and stress. */
export function reviewPass(script: Script, heard: TimedWord[], pcm: Int16Array, options: MatchOptions): Reviewed {
  const match = matchHeard(script.words, heardTokens(heard.map((w) => w.word).join(" ")), options);
  const times = new WordClock(script.words, options).update(heard);
  const delivery = judgeDelivery(deliveryMarks(script), times.saidAt, match.states, times.endAt);
  return {
    match,
    delivery,
    review: {
      source: "pass",
      times,
      stress: judgeStress(script, times, match.states, pcm),
      pace: partPace(script, times, match.states),
      speechSecs: speechSecs(times),
      heard,
    },
  };
}

/** Without a recording: the live match, timed by when each word was first heard. */
export function reviewLive(script: Script, match: MatchResult, saidAt: (number | undefined)[], judgeTiming: boolean): Reviewed {
  const times: WordTimes = { saidAt: judgeTiming ? saidAt : [], endAt: [] };
  return {
    match,
    delivery: judgeDelivery(deliveryMarks(script), times.saidAt, match.states),
    review: { source: "live", times, stress: null, pace: partPace(script, times, match.states), speechSecs: speechSecs({ saidAt, endAt: [] }), heard: [] },
  };
}

/** Joins the streamed PCM chunks into one array. */
export function joinPcm(chunks: ArrayBuffer[]): Int16Array {
  const out = new Int16Array(chunks.reduce((n, c) => n + c.byteLength / 2, 0));
  let at = 0;
  for (const c of chunks) { out.set(new Int16Array(c), at); at += c.byteLength / 2; }
  return out;
}
