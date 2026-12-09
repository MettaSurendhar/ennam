import { describe, expect, it } from "vitest";
import { matchHeard } from "./matcher";
import { toMetrics } from "./metrics";
import { scoreRun } from "./score";
import { TERMS, W, plain, said, script } from "./testFixtures";
import type { RunReport } from "./types";

const run = { mode: "listen" as const, focusSegmentId: null, durationMs: 30_000 };

function reportFor(heardText: string, elapsedSec = 30): RunReport {
  const r = matchHeard(W, said(heardText));
  return scoreRun({ script, states: r.states, spoken: r.spoken, fillers: r.fillers, elapsedSec, targetSec: 60, keyTerms: TERMS });
}

// docs/REHEARSAL.md §10.1: building RehearsalMetricsV2 from a report.
describe("toMetrics", () => {
  it("never contains a word that was heard but isn't in the script or the filler list", () => {
    const heard = `${plain(0)} honestly nobody likes doing it daily uh basically so we built a QR code attendance app kavya's secret`;
    const json = JSON.stringify(toMetrics(reportFor(heard), run));
    for (const word of ["honestly", "nobody", "likes", "daily", "kavya", "secret"]) expect(json).not.toContain(word);
    expect(json).toContain("basically");
  });

  it("caps slips, fillers, slip text, terms and parts", () => {
    const base = reportFor(plain(0));
    const long = "x".repeat(300);
    const report: RunReport = {
      ...base,
      slips: Array.from({ length: 14 }, (_, i) => ({ segmentId: `s${i + 1}`, title: "T", words: [], text: long })),
      fillers: { total: 40, top: ["um", "uh", "er", "erm", "ah", "hmm", "basically"].map((word) => ({ word, count: 2 })) },
      keyTerms: Array.from({ length: 15 }, (_, i) => ({ term: `term ${i}`, said: false })),
      perSegment: Array.from({ length: 15 }, (_, i) => ({ segmentId: `s${i + 1}`, said: 1, total: 2, missed: 1 })),
    };
    const m = toMetrics(report, run);
    expect(m.slips).toHaveLength(10);
    expect(m.slips.every((s) => s.text.length <= 120)).toBe(true);
    expect(m.fillers.top).toHaveLength(5);
    expect(m.key_terms).toHaveLength(12);
    expect(m.per_segment).toHaveLength(12);
  });

  it("keeps wpm null or within 0–400, and the duration and score in range", () => {
    expect(toMetrics(reportFor(plain(0), 5), run).wpm).toBeNull();
    const fast = { ...reportFor(plain(0)), wpm: 900, score: 140 };
    const m = toMetrics(fast, { ...run, durationMs: 9_000_000 });
    expect(m.wpm).toBe(400);
    expect(m.score).toBe(100);
    expect(m.duration_ms).toBe(3_600_000);
  });

  it("marks sample runs and practice runs", () => {
    const m = toMetrics(reportFor(plain(0)), { mode: "clock", focusSegmentId: "s2", durationMs: 1000, sample: true });
    expect(m).toMatchObject({ v: 2, mode: "clock", sample: true, focus_segment_id: "s2" });
    expect(toMetrics(reportFor(plain(0)), run)).not.toHaveProperty("sample");
  });
});
