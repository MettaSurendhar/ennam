import { FILLERS } from "./normalize";
import type { RehearsalMetricsV2, RunReport } from "./types";

export type RunInfo = {
  mode: "listen" | "clock";
  focusSegmentId: string | null;
  durationMs: number;
  sample?: boolean;
};

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/**
 * What a run saves (docs/REHEARSAL.md §9): numbers and script text only. Slips are script words,
 * and filler words are kept only if they're on the FILLERS list, so nothing the speaker said
 * outside the script can reach the database.
 */
export function toMetrics(report: RunReport, run: RunInfo): RehearsalMetricsV2 {
  return {
    v: 2,
    mode: run.mode,
    ...(run.sample ? { sample: true } : {}),
    focus_segment_id: run.focusSegmentId,
    duration_ms: Math.round(clamp(run.durationMs, 0, 3_600_000)),
    wpm: report.wpm === null ? null : Math.round(clamp(report.wpm, 0, 400)),
    score: Math.round(clamp(report.score, 0, 100)),
    parts: { ...report.parts },
    max: { accuracy: report.max.accuracy, key_terms: report.max.key_terms },
    coverage: clamp(report.coverage, 0, 1),
    key_terms: report.keyTerms.slice(0, 12).map(({ term, said }) => ({ term, said })),
    fillers: {
      total: report.fillers.total,
      top: report.fillers.top.filter((f) => FILLERS.has(f.word)).slice(0, 5).map(({ word, count }) => ({ word, count })),
    },
    slips: report.slips.slice(0, 10).map((slip) => ({ segment_id: slip.segmentId, text: slip.text.slice(0, 120) })),
    per_segment: report.perSegment.slice(0, 12).map((p) => ({ segment_id: p.segmentId, said: p.said, total: p.total })),
  };
}
