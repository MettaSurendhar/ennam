// Runs (REHEARSAL.md §8–9). The last report lives in memory only, so the Report screen can show
// slips in context and mark "Fixed in practice". What's saved is RehearsalMetricsV2: numbers and
// script text, never what was heard. Your own talks save to the server; demos are read-only, so
// their runs stay in this browser's localStorage, after the demo's seeded sample runs.
import { create } from "zustand";
import { api } from "../api/client";
import type { SessionDetail } from "../api/types";
import { toast } from "../ui/toasts";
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

/** What the server said about a talk when it was opened: whose it is, its draft, and its runs (oldest first). */
type TalkRuns = { demo: boolean; versionId: string | null; targetMs: number | null; server: RehearsalMetricsV2[] };
const talks = new Map<string, TalkRuns>();

/** Called when a talk opens: its runs from the server. */
export function loadTalkRuns(detail: SessionDetail): void {
  talks.set(detail.session.id, {
    demo: detail.session.is_demo === 1,
    versionId: detail.latest_flow?.id ?? null,
    targetMs: detail.latest_flow?.flow.target_seconds != null ? detail.latest_flow.flow.target_seconds * 1000 : null,
    server: detail.last_rehearsals.flatMap((r) => (r.metrics ? [r.metrics] : [])).reverse(),
  });
}

function localRuns(talkId: string): RehearsalMetricsV2[] {
  try {
    const rows = JSON.parse(localStorage.getItem(KEY(talkId)) ?? "[]") as unknown;
    return Array.isArray(rows) ? (rows as RehearsalMetricsV2[]) : [];
  } catch {
    return [];
  }
}

/** Every saved run of a talk, oldest first: the server's, then (for a demo) this browser's. */
export function savedRuns(talkId: string): RehearsalMetricsV2[] {
  const talk = talks.get(talkId);
  if (!talk) return localRuns(talkId);
  return talk.demo ? [...talk.server, ...localRuns(talkId)] : talk.server;
}

export const fullRuns = (talkId: string): RehearsalMetricsV2[] => savedRuns(talkId).filter((r) => r.focus_segment_id === null);

function save(talkId: string, metrics: RehearsalMetricsV2): void {
  const talk = talks.get(talkId);
  if (talk && !talk.demo && talk.versionId) {
    talk.server = [...talk.server, metrics];
    void api.addRehearsal(talkId, metrics, talk.versionId, talk.targetMs).catch(() => toast("This run couldn't be saved. Its report is still here until you leave."));
    return;
  }
  localStorage.setItem(KEY(talkId), JSON.stringify([...localRuns(talkId), metrics].slice(-MAX_SAVED)));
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
