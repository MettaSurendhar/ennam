// The review of a finished run (REHEARSAL.md §8.1). Pure: no DOM, no network.
// With Deepgram, the run's recording is transcribed once more after Stop (the careful pass): every
// word then has its time in the audio, and the audio itself shows modulation: which bold words were
// stressed, which lines were flat, and which sentences trailed off (prosody.ts).
// Without it (the browser's listening, or the pass failed), the live words and their arrival times
// are used, and stress isn't judged.
import { deliveryMarks, judgeDelivery, type DeliveryResult, type Judged } from "./delivery";
import type { TimedWord } from "./deepgramResults";
import { matchHeard, type MatchOptions } from "./matcher";
import { heardTokens } from "./normalize";
import { calmSecs } from "./pace";
import { levelDb, lineProsody, median, pitchIn, pitchTrack, STRESS_ST, trimToVoice, type LineProsody, type PitchTrack } from "./prosody";
import type { MatchResult, Script, WordState } from "./types";
import { WordClock, type WordTimes } from "./wordTimes";

export const STRESS_DB = 2; // a stressed word: at least this much louder than its line's other words (or STRESS_ST higher)
const MIN_COMPARE_WORDS = 3;
const MIN_PACE_WORDS = 5;

export type StressMark = { start: number; end: number };
/** db: louder than the rest of its line; st: higher, in semitones (null when there was no voice to track). */
export type StressResult = { mark: StressMark; status: Judged; db: number | null; st: number | null };
/** A part's pace: words a minute, and the time it took against the time a calm pace takes (s). */
export type PartPace = { segmentId: string; wpm: number | null; secs: number | null; calmSecs: number | null };
export type RunReview = {
  /** "pass": from the careful pass on the recording; "live": from what was heard during the run. */
  source: "pass" | "live";
  /** With "live": why there was no careful pass, in words for the report. */
  why?: string;
  times: WordTimes;
  /** null when stress can't be judged (no recording). */
  stress: StressResult[] | null;
  /** Each line's modulation, from the recording; null without one. */
  lines: LineProsody[] | null;
  pace: PartPace[];
  /** Speaking time, from the first word heard to the last; null when too little was heard. */
  speechSecs: number | null;
  /** The pass's words, to show what was heard in place of missed ones. Memory only, never saved. */
  heard: TimedWord[];
  /** How far the stage's gold trailed your voice: the median, over words, of when the stage heard a
   *  word minus when you said it (in the recording). Hybrid runs only; for ?debug=1. */
  stageLagMs?: number | null;
};

const MIN_LAG_WORDS = 5;

/** The median delay between saying a word and the stage hearing it. offsetMs maps the recording's time onto the run's clock. */
export function stageLag(liveAt: (number | undefined)[], passAt: (number | undefined)[], offsetMs: number): number | null {
  const lags = liveAt.flatMap((t, i) => (t === undefined || passAt[i] === undefined ? [] : [t - (passAt[i]! + offsetMs)]));
  return lags.length >= MIN_LAG_WORDS ? Math.round(median(lags)) : null;
}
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

/** Each bold phrase against the other words on its line: STRESS_DB louder or STRESS_ST higher is "held". */
export function judgeStress(script: Script, times: WordTimes, states: WordState[], pcm: Int16Array, track: PitchTrack): StressResult[] {
  const level = (i: number): number | null => {
    const a = times.saidAt[i];
    const b = times.endAt[i];
    return states[i] === "ok" && a !== undefined && b !== undefined ? levelDb(pcm, a, b) : null;
  };
  const lineOf = new Map<number, number[]>();
  for (const g of script.segs) for (const line of g.lines) for (const w of line.words) lineOf.set(w, line.words);
  const pitchOf = (words: number[]): number[] => words.flatMap((i) => pitchIn(track, times.saidAt[i]!, times.endAt[i]!));
  return stressMarks(script).map((mark) => {
    const open = { mark, status: "open" as Judged, db: null, st: null };
    const own: number[] = [];
    for (let i = mark.start; i <= mark.end; i++) {
      const l = level(i);
      if (l === null) return open;
      own.push(l);
    }
    const plain = (lineOf.get(mark.start) ?? []).filter((i) => !script.words[i]!.stress && level(i) !== null);
    if (plain.length < MIN_COMPARE_WORDS) return open;
    const db = own.reduce((x, y) => x + y, 0) / own.length - median(plain.map((i) => level(i)!));
    const ownPitch = pitchOf(Array.from({ length: mark.end - mark.start + 1 }, (_, k) => mark.start + k));
    const linePitch = pitchOf(plain);
    const st = ownPitch.length && linePitch.length ? median(ownPitch) - median(linePitch) : null;
    const held = db >= STRESS_DB || (st !== null && st >= STRESS_ST);
    return { mark, status: held ? "held" : "rushed", db: Math.round(db * 10) / 10, st: st === null ? null : Math.round(st * 10) / 10 };
  });
}

/** Each part's pace, from the first word said in it to the end of the last. */
export function partPace(script: Script, times: WordTimes, states: WordState[]): PartPace[] {
  return script.segs.map((g) => {
    const said: number[] = [];
    const ends: number[] = [];
    for (let i = g.start; i < g.end; i++) {
      const t = times.saidAt[i];
      if (states[i] !== "ok" || t === undefined) continue;
      said.push(t);
      ends.push(times.endAt[i] ?? t);
    }
    const none = { segmentId: g.segmentId, wpm: null, secs: null, calmSecs: null };
    if (said.length < MIN_PACE_WORDS) return none;
    const secs = (Math.max(...ends) - Math.min(...said)) / 1000;
    if (secs <= 0) return none;
    return { segmentId: g.segmentId, wpm: Math.round((said.length * 60) / secs), secs: Math.round(secs * 10) / 10, calmSecs: Math.round(calmSecs(said.length) * 10) / 10 };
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
  // Word ends trimmed to the voice, so pauses and line endings are measured from the sound.
  const times = trimToVoice(new WordClock(script.words, options).update(heard), pcm);
  const delivery = judgeDelivery(deliveryMarks(script), times.saidAt, match.states, times.endAt);
  const track = pitchTrack(pcm);
  return {
    match,
    delivery,
    review: {
      source: "pass",
      times,
      stress: judgeStress(script, times, match.states, pcm, track),
      lines: lineProsody(script, times, match.states, pcm, track),
      pace: partPace(script, times, match.states),
      speechSecs: speechSecs(times),
      heard,
    },
  };
}

/** Without a recording: the live match, timed by when each word was first heard. */
export function reviewLive(script: Script, match: MatchResult, saidAt: (number | undefined)[], judgeTiming: boolean, why?: string): Reviewed {
  const times: WordTimes = { saidAt: judgeTiming ? saidAt : [], endAt: [] };
  return {
    match,
    delivery: judgeDelivery(deliveryMarks(script), times.saidAt, match.states),
    review: { source: "live", why, times, stress: null, lines: null, pace: partPace(script, times, match.states), speechSecs: speechSecs({ saidAt, endAt: [] }), heard: [] },
  };
}

/** Joins the streamed PCM chunks into one array. */
export function joinPcm(chunks: ArrayBuffer[]): Int16Array {
  const out = new Int16Array(chunks.reduce((n, c) => n + c.byteLength / 2, 0));
  let at = 0;
  for (const c of chunks) { out.set(new Int16Array(c), at); at += c.byteLength / 2; }
  return out;
}
