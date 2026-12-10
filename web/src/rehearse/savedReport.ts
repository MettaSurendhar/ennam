// A run's report as it's saved on the server, so it opens again later or on another device
// (REHEARSAL.md §9.1). It keeps the talk's words, the score and the delivery numbers. Never what was
// heard: the review's heard words and the recording stay in this browser's memory only.
import type { DeliveryResult } from "./delivery";
import type { RunReview } from "./review";
import type { FinishedRun } from "./runs";
import type { RunReport, Script } from "./types";

type SavedReview = Omit<RunReview, "heard" | "stageLagMs" | "times"> & { times: { saidAt: (number | null)[]; endAt: (number | null)[] } };

export type SavedReport = {
  v: 1;
  focus_segment_id: string | null;
  focus_label: string;
  secs: number;
  script: Script;
  report: RunReport;
  delivery: DeliveryResult;
  review: SavedReview | null;
};

// JSON has no "undefined": a word never heard is null on the server.
const toNulls = (xs: (number | undefined)[]): (number | null)[] => Array.from(xs, (x) => (x === undefined ? null : x));
const fromNulls = (xs: (number | null)[]): (number | undefined)[] => xs.map((x) => (x === null ? undefined : x));

export function toSavedReport(run: Pick<FinishedRun, "focusSegmentId" | "focusLabel" | "secs" | "script" | "report" | "delivery" | "review">): SavedReport {
  const r = run.review;
  return {
    v: 1,
    focus_segment_id: run.focusSegmentId,
    focus_label: run.focusLabel,
    secs: run.secs,
    script: run.script,
    report: run.report,
    delivery: run.delivery,
    review: r
      ? {
          source: r.source,
          ...(r.why !== undefined ? { why: r.why } : {}),
          times: { saidAt: toNulls(r.times.saidAt), endAt: toNulls(r.times.endAt) },
          stress: r.stress,
          lines: r.lines,
          pace: r.pace,
          speechSecs: r.speechSecs,
        }
      : null,
  };
}

/** A saved report as a run to show. `restored`: what was heard and the recording aren't there. */
export function fromSavedReport(talkId: string, saved: SavedReport, n: number | null): FinishedRun {
  const r = saved.review;
  return {
    talkId,
    report: saved.report,
    script: saved.script,
    delivery: saved.delivery,
    review: r ? { ...r, times: { saidAt: fromNulls(r.times.saidAt), endAt: fromNulls(r.times.endAt) }, heard: [] } : undefined,
    audio: null,
    focusSegmentId: saved.focus_segment_id,
    focusLabel: saved.focus_label,
    secs: saved.secs,
    n,
    fixed: [],
    restored: true,
  };
}
