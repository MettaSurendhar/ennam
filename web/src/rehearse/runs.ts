// Runs (REHEARSAL.md §8–9). What's saved is RehearsalMetricsV2 and, for your own talks, the full
// report (savedReport.ts): numbers and the talk's words, never what was heard. Your own talks save
// to the server, so their reports open again later or on another device; demos are read-only, so
// their runs stay in this browser's localStorage, after the demo's seeded sample runs.
import { create } from "zustand";
import { api } from "../api/client";
import type { SessionDetail } from "../api/types";
import { toast } from "../ui/toasts";
import { toMetrics } from "./metrics";
import { fromSavedReport, toSavedReport } from "./savedReport";
import type { DeliveryResult } from "./delivery";
import type { RunReview } from "./review";
import type { RehearsalMetricsV2, RunReport, Script } from "./types";
import { talkSecs } from "../talk/model";

export type FinishedRun = {
  talkId: string;
  report: RunReport;
  script: Script;
  delivery: DeliveryResult;
  /** How the run was judged, word by word. Saved with the report, except the words heard. */
  review?: RunReview;
  /** The run's recording (Deepgram only), for "Play yours". Memory only: never saved, and replaced by the next run. */
  audio?: Int16Array | null;
  focusSegmentId: string | null;
  focusLabel: string;
  secs: number;
  n: number | null;
  fixed: string[];
  /** Opened from the server: what was heard ("heard instead") and the recording aren't there. */
  restored?: boolean;
};

const KEY = (talkId: string): string => `ennam-runs:${talkId}`;
const MAX_SAVED = 20;

/** What the server said about a talk when it was opened: whose it is, its draft, and its runs (oldest first). */
type ServerRun = { id: string; metrics: RehearsalMetricsV2; hasReport: boolean };
type TalkRuns = { demo: boolean; versionId: string | null; targetMs: number | null; rows: ServerRun[]; server: RehearsalMetricsV2[] };
const talks = new Map<string, TalkRuns>();

/** Called when a talk opens: its runs from the server. */
export function loadTalkRuns(detail: SessionDetail): void {
  const rows = detail.last_rehearsals.flatMap((r) => (r.metrics ? [{ id: r.id, metrics: r.metrics, hasReport: r.has_report === true }] : [])).reverse();
  talks.set(detail.session.id, {
    demo: detail.session.is_demo === 1,
    versionId: detail.latest_flow?.id ?? null,
    // Runs are timed against the talk itself, at a calm pace (as the stage shows it); a talk with no parts
    // yet falls back to the length asked for.
    targetMs: detail.latest_flow?.flow.segments?.length ? talkSecs(detail.latest_flow.flow) * 1000
      : detail.latest_flow?.flow.target_seconds != null ? detail.latest_flow.flow.target_seconds * 1000 : null,
    rows,
    server: rows.map((r) => r.metrics),
  });
}

/** Whether the server holds a report for this talk to open (so the Report step is open on a new device). */
export const hasSavedReport = (detail: SessionDetail): boolean => detail.last_rehearsals.some((r) => r.has_report === true);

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

function save(talkId: string, metrics: RehearsalMetricsV2, run: Omit<FinishedRun, "n" | "fixed">): void {
  const talk = talks.get(talkId);
  if (talk && !talk.demo && talk.versionId) {
    talk.server = [...talk.server, metrics];
    void api.addRehearsal(talkId, metrics, talk.versionId, talk.targetMs, toSavedReport(run))
      .then(({ id }) => { talk.rows = [...talk.rows, { id, metrics, hasReport: true }]; })
      .catch(() => toast("This run couldn't be saved. Its report is still here until you leave."));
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
    save(talkId, toMetrics(input.report, { mode: "listen", focusSegmentId, durationMs: input.secs * 1000 }), input);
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

const restoring = new Map<string, Promise<void>>();

/**
 * Opens the talk's saved reports when this device has none in memory (another device, or a reload):
 * the latest full run's report, and the newest practice report of each part since, as chips.
 * "Fixed in practice" is worked out again from the clean practice runs.
 */
export function restoreReports(talkId: string): Promise<void> {
  if (useRuns.getState().last[talkId]) return Promise.resolve();
  const pending = restoring.get(talkId) ?? (async () => {
    const talk = talks.get(talkId);
    if (!talk) return;
    const fullAt = talk.rows.map((r, k) => (r.hasReport && r.metrics.focus_segment_id === null ? k : -1)).filter((k) => k >= 0).pop();
    if (fullAt === undefined) return;
    const after = talk.rows.slice(fullAt + 1).filter((r) => r.hasReport && r.metrics.focus_segment_id !== null);
    const newestPerPart = [...new Map(after.map((r) => [r.metrics.focus_segment_id!, r])).values()];
    try {
      const n = talk.rows.slice(0, fullAt + 1).filter((r) => r.metrics.focus_segment_id === null).length;
      const full = fromSavedReport(talkId, (await api.getRunReport(talkId, talk.rows[fullAt]!.id)).report, n);
      const practice = Object.fromEntries(await Promise.all(newestPerPart.map(async (r) =>
        [r.metrics.focus_segment_id!, fromSavedReport(talkId, (await api.getRunReport(talkId, r.id)).report, null)] as const)));
      full.fixed = after.filter((r) => r.metrics.slips.length === 0).map((r) => r.metrics.focus_segment_id!);
      if (useRuns.getState().last[talkId]) return; // a run finished meanwhile
      const s = useRuns.getState();
      useRuns.setState({ last: { ...s.last, [talkId]: full }, lastFull: { ...s.lastFull, [talkId]: full }, practice: { ...s.practice, [talkId]: practice } });
    } catch {
      toast("Your last report couldn't be opened. Rehearse again to get a new one.");
    }
  })();
  restoring.set(talkId, pending);
  void pending.finally(() => restoring.delete(talkId));
  return pending;
}
