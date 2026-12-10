// Runs (REHEARSAL.md §8–9). The last report lives in memory only, so the Report screen can show
// slips in context and mark "Fixed in practice". What's saved is RehearsalMetricsV2: numbers and
// script text, never what was heard. Saved per browser in localStorage (K5 adds the server for
// your own talks; demos stay in localStorage).
import { create } from "zustand";
import { toMetrics } from "./metrics";
import type { DeliveryResult } from "./delivery";
import type { RunReview } from "./review";
import type { RehearsalMetricsV2, RunReport, Script } from "./types";

export type FinishedRun = {
  talkId: string;
  report: RunReport;
  script: Script;
  delivery: DeliveryResult;
  /** How the run was judged, word by word. Memory only: never saved. */
  review?: RunReview;
  /** The run's recording (Deepgram only), for "Play yours". Memory only: never saved, and replaced by the next run. */
  audio?: Int16Array | null;
  focusSegmentId: string | null;
  focusLabel: string;
  secs: number;
  n: number | null;
  fixed: string[];
};

const KEY = (talkId: string): string => `ennam-runs:${talkId}`;
const MAX_SAVED = 20;

export function savedRuns(talkId: string): RehearsalMetricsV2[] {
  try {
    const rows = JSON.parse(localStorage.getItem(KEY(talkId)) ?? "[]") as unknown;
    return Array.isArray(rows) ? (rows as RehearsalMetricsV2[]) : [];
  } catch {
    return [];
  }
}

export const fullRuns = (talkId: string): RehearsalMetricsV2[] => savedRuns(talkId).filter((r) => r.focus_segment_id === null);

function save(talkId: string, metrics: RehearsalMetricsV2): void {
  localStorage.setItem(KEY(talkId), JSON.stringify([...savedRuns(talkId), metrics].slice(-MAX_SAVED)));
}

type RunState = {
  /** The report on screen, per talk. */
  last: Record<string, FinishedRun>;
  lastFull: Record<string, FinishedRun>;
  /** Practice runs since the last full run, the newest per part, so each report can be opened again. */
  practice: Record<string, Record<string, FinishedRun>>;
  finish: (run: Omit<FinishedRun, "n" | "fixed">) => FinishedRun;
  showFull: (talkId: string) => void;
  showPractice: (talkId: string, segmentId: string) => void;
};

export const useRuns = create<RunState>((set, get) => ({
  last: {},
  lastFull: {},
  practice: {},
  finish: (input) => {
    const { talkId, focusSegmentId } = input;
    save(talkId, toMetrics(input.report, { mode: "listen", focusSegmentId, durationMs: input.secs * 1000 }));
    const lastFull = get().lastFull[talkId];
    if (focusSegmentId) {
      const run: FinishedRun = { ...input, n: null, fixed: [] };
      const clean = input.report.slips.length === 0;
      const updatedFull = lastFull && clean && !lastFull.fixed.includes(focusSegmentId)
        ? { ...lastFull, fixed: [...lastFull.fixed, focusSegmentId] }
        : lastFull;
      set({
        last: { ...get().last, [talkId]: run },
        lastFull: updatedFull ? { ...get().lastFull, [talkId]: updatedFull } : get().lastFull,
        practice: { ...get().practice, [talkId]: { ...get().practice[talkId], [focusSegmentId]: run } },
      });
      return run;
    }
    const run: FinishedRun = { ...input, n: fullRuns(talkId).length, fixed: [] };
    set({ last: { ...get().last, [talkId]: run }, lastFull: { ...get().lastFull, [talkId]: run }, practice: { ...get().practice, [talkId]: {} } });
    return run;
  },
  showFull: (talkId) => {
    const full = get().lastFull[talkId];
    if (full) set({ last: { ...get().last, [talkId]: full } });
  },
  showPractice: (talkId, segmentId) => {
    const run = get().practice[talkId]?.[segmentId];
    if (run) set({ last: { ...get().last, [talkId]: run } });
  },
}));
