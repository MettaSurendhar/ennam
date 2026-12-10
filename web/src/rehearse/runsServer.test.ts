import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api/client";
import type { SessionDetail } from "../api/types";
import { matchHeard } from "./matcher";
import { heardTokens } from "./normalize";
import { fullRuns, loadTalkRuns, restoreReports, useRuns } from "./runs";
import { fromSavedReport, toSavedReport } from "./savedReport";
import { scoreRun } from "./score";
import { buildScript } from "./script";
import type { RehearsalMetricsV2 } from "./types";

// K5 (REHEARSAL.md §9): your own talks save runs to the server; demos keep them in this browser,
// after the demo's seeded sample runs.
const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
});

const segments = [{ id: "s1", title: "Opening", text: "Every class starts with *five minutes* of roll call." }];
const sample = (score: number): RehearsalMetricsV2 => ({
  v: 2, mode: "listen", sample: true, focus_segment_id: null, duration_ms: 60_000, wpm: 130, score,
  parts: { accuracy: 30, key_terms: 15, pace: 15, fluency: 15, timing: 10 }, max: { accuracy: 40, key_terms: 15 },
  coverage: 0.8, key_terms: [], fillers: { total: 0, top: [] }, slips: [], per_segment: [],
});
const detail = (id: string, demo: boolean): SessionDetail => ({
  session: { id, is_demo: demo ? 1 : 0 },
  latest_flow: { id: "6f9619ff-8b86-4011-b42d-00c04fc964ff", flow: { target_seconds: 90 } },
  last_rehearsals: [{ id: "b", created_at: "2026-12-10", metrics: sample(74) }, { id: "a", created_at: "2026-12-09", metrics: sample(52) }],
} as unknown as SessionDetail);

function run(talkId: string) {
  const script = buildScript(segments);
  const m = matchHeard(script.words, heardTokens("every class starts with five minutes of roll call"));
  const report = scoreRun({ script, states: m.states, spoken: m.spoken, fillers: m.fillers, elapsedSec: 20, targetSec: null, focus: false });
  return useRuns.getState().finish({ talkId, report, script, delivery: { pauses: [], slows: [] }, focusSegmentId: null, focusLabel: "", secs: 20 });
}

beforeEach(() => {
  store.clear();
  useRuns.setState({ last: {}, lastFull: {}, practice: {} });
  vi.restoreAllMocks();
});

describe("saved runs", () => {
  it("a demo shows its sample runs, 52 then 74, then this browser's runs", () => {
    loadTalkRuns(detail("demo", true));
    run("demo");
    expect(fullRuns("demo").map((r) => r.score)).toEqual([52, 74, expect.any(Number)]);
    expect(store.has("ennam-runs:demo")).toBe(true);
  });

  it("a run on your own talk goes to the server, numbers only, and joins the trend at once", () => {
    const save = vi.spyOn(api, "addRehearsal").mockResolvedValue({ id: "r1" });
    loadTalkRuns(detail("mine", false));
    const done = run("mine");
    expect(save).toHaveBeenCalledOnce();
    const [talkId, metrics, versionId, targetMs, report] = save.mock.calls[0]!;
    expect([talkId, versionId, targetMs]).toEqual(["mine", "6f9619ff-8b86-4011-b42d-00c04fc964ff", 90_000]);
    expect(metrics.score).toBe(done.report.score);
    expect(report.report.score).toBe(done.report.score);
    expect(fullRuns("mine")).toHaveLength(3);
    expect(store.has("ennam-runs:mine")).toBe(false);
  });

  it("a saved report holds nothing heard and opens again as the same report", () => {
    const done = run("solo");
    const withHeard = { ...done, review: { source: "pass" as const, times: { saidAt: [100, undefined], endAt: [400, undefined] }, stress: [], lines: [], pace: [], speechSecs: 1, heard: [{ word: "something said", startMs: 0, endMs: 1 }] } };
    const saved = toSavedReport(withHeard);
    const text = JSON.stringify(saved);
    expect(text).not.toContain("something said");
    expect(text).not.toContain("\"heard\":");
    const back = fromSavedReport("solo", JSON.parse(text), 1);
    expect(back.report).toEqual(done.report);
    expect(back.review!.times.saidAt).toEqual([100, undefined]);
    expect(back.restored).toBe(true);
    expect(back.audio).toBeNull();
  });

  it("on another device, the latest full report opens with its practice reports, and a clean practice marks its part fixed", async () => {
    const full = toSavedReport(run("x"));
    const practice = { ...full, focus_segment_id: "s1", focus_label: "part 1, Opening" };
    useRuns.setState({ last: {}, lastFull: {}, practice: {} });
    const clean = { ...sample(90), sample: undefined, focus_segment_id: "s1", slips: [] };
    loadTalkRuns({
      session: { id: "other", is_demo: 0 },
      latest_flow: { id: "6f9619ff-8b86-4011-b42d-00c04fc964ff", flow: { target_seconds: 90 } },
      last_rehearsals: [
        { id: "p1", created_at: "3", metrics: clean, has_report: true },
        { id: "f1", created_at: "2", metrics: { ...sample(70), sample: undefined }, has_report: true },
        { id: "f0", created_at: "1", metrics: sample(52), has_report: false },
      ],
    } as unknown as SessionDetail);
    const get = vi.spyOn(api, "getRunReport").mockImplementation(async (_talk, id) => ({ report: id === "p1" ? practice : full }));
    await restoreReports("other");
    expect(get.mock.calls.map((c) => c[1]).sort()).toEqual(["f1", "p1"]);
    const state = useRuns.getState();
    expect(state.last.other!.n).toBe(2);
    expect(state.lastFull.other!.fixed).toEqual(["s1"]);
    expect(state.practice.other!.s1!.focusLabel).toBe("part 1, Opening");
  });
});
