// Types for the listening engine (docs/REHEARSAL.md). Pure data: no DOM.

export type WordState = "up" | "ok" | "bad" | "skip";

export type SegmentInput = { id: string; title: string; role?: string | null; text: string };

export type ScriptWord = {
  i: number;
  raw: string;
  n: string;
  seg: number;
  segmentId: string;
  stress: boolean;
  slow: boolean;
  small: boolean;
};

export type ScriptLine = { gapBefore: boolean; words: number[] };

export type ScriptSegment = {
  segmentId: string;
  title: string;
  role: string | null;
  start: number;
  end: number;
  lines: ScriptLine[];
};

export type Script = { words: ScriptWord[]; segs: ScriptSegment[] };

export type MatchResult = {
  states: WordState[]; pos: number; fillers: string[]; spoken: number; lost: number;
  /** With the stage option: what the live stage shows, and where "You are here" sits (≥ pos). */
  shown?: WordState[]; ahead?: number;
};

export type RecognitionResult = { transcript: string; isFinal: boolean };

export type TalkLanguage = "ta" | "hi" | "en";

export type Slip = { segmentId: string; title: string; words: number[]; text: string };

export type Remark = { good: boolean; text: string };

export type ScoreParts = { accuracy: number; key_terms: number; pace: number; fluency: number; timing: number };

export type RunReport = {
  score: number;
  parts: ScoreParts;
  max: ScoreParts;
  wpm: number | null;
  coverage: number;
  keyTerms: { term: string; said: boolean }[];
  fillers: { total: number; top: { word: string; count: number }[] };
  slips: Slip[];
  perSegment: { segmentId: string; said: number; total: number; missed: number }[];
  why: Record<keyof ScoreParts, string>;
  remarks: Remark[];
  verdict: string;
  motivation: string;
};

// Saved on each rehearsal row (REHEARSAL.md §9). Numbers and script text only, never heard words.
export type RehearsalMetricsV2 = {
  v: 2;
  mode: "listen" | "clock";
  sample?: boolean;
  focus_segment_id: string | null;
  duration_ms: number;
  wpm: number | null;
  score: number;
  parts: ScoreParts;
  max: { accuracy: number; key_terms: number };
  coverage: number;
  key_terms: { term: string; said: boolean }[];
  fillers: { total: number; top: { word: string; count: number }[] };
  slips: { segment_id: string; text: string }[];
  per_segment: { segment_id: string; said: number; total: number }[];
};
