import { beforeEach, describe, expect, it } from "vitest";
import { matchHeard } from "./matcher";
import { heardTokens } from "./normalize";
import { fullRuns, savedRuns, useRuns } from "./runs";
import { scoreRun } from "./score";
import { buildScript } from "./script";

// Vitest runs in Node: a tiny in-memory localStorage.
const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
});

const segments = [
  { id: "s1", title: "Opening", text: "Every class starts with *five minutes* of roll call." },
  { id: "s2", title: "Proof", text: "We tested it with *60 students* in one real class." },
];

function run(heard: string, focus: string | null) {
  const script = buildScript(focus ? segments.filter((s) => s.id === focus) : segments);
  const m = matchHeard(script.words, heardTokens(heard));
  const report = scoreRun({ script, states: m.states, spoken: m.spoken, fillers: m.fillers, elapsedSec: 20, targetSec: null, focus: Boolean(focus) });
  return useRuns.getState().finish({ talkId: "t1", report, script, delivery: { pauses: [], slows: [] }, focusSegmentId: focus, focusLabel: focus ?? "", secs: 20 });
}

beforeEach(() => {
  store.clear();
  useRuns.setState({ last: {}, lastFull: {} });
});

describe("runs", () => {
  it("numbers full runs and marks a slip fixed after a clean practice run of its part", () => {
    const full = run("every class starts with five minutes of roll call we tested it with sixty students", null);
    expect(full.n).toBe(1);
    expect(full.report.slips.map((s) => s.segmentId)).toEqual(["s2"]);

    run("we tested it with sixty students in one real class", "s2");
    expect(useRuns.getState().last.t1?.focusSegmentId).toBe("s2");
    expect(useRuns.getState().lastFull.t1?.fixed).toEqual(["s2"]);

    useRuns.getState().showFull("t1");
    expect(useRuns.getState().last.t1?.n).toBe(1);
  });

  it("a practice run with slips fixes nothing", () => {
    run("every class starts with five minutes of roll call we tested it", null);
    run("we tested it with sixty", "s2");
    expect(useRuns.getState().lastFull.t1?.fixed).toEqual([]);
  });

  it("saves numbers and script text only, and keeps full runs apart from practice runs", () => {
    run("um honestly every class starts with five minutes of roll call my secret ad lib", null);
    run("we tested it with sixty students in one real class", "s2");
    const saved = JSON.stringify(savedRuns("t1"));
    for (const word of ["honestly", "secret", "ad lib"]) expect(saved).not.toContain(word);
    expect(savedRuns("t1")).toHaveLength(2);
    expect(fullRuns("t1")).toHaveLength(1);
  });

  it("keeps each part's latest practice report to open again, until the next full run", () => {
    useRuns.setState({ practice: {} });
    run("every class starts with five minutes of roll call we tested it", null);
    run("we tested it with sixty", "s2");
    const second = run("we tested it with sixty students in one real class", "s2");
    useRuns.getState().showFull("t1");
    useRuns.getState().showPractice("t1", "s2");
    expect(useRuns.getState().last.t1).toBe(second);
    run("every class starts with five minutes of roll call", null);
    expect(useRuns.getState().practice.t1).toEqual({});
  });
});
