import fs from "node:fs";
import { describe, expect, it } from "vitest";
import type { Flow } from "./schema.js";
import { sentencesOf, validateFlowOutput } from "./validate.js";

const limits = { maxPartWords: 45, maxSentences: 3 };
const words = (n: number, w = "word") => Array.from({ length: n }, () => w).join(" ");

const talk = (): Flow => ({
  title: "QR attendance",
  language: "en",
  target_seconds: 90,
  segments: [
    { id: "s1", kind: "opening", role: "hook", title: "Roll call", text: "How long does roll call take in *your* class? // Five minutes, every hour.", slide_hint: null, delivery: { pace: "normal", cue: "Ask, then pause." } },
    { id: "s2", kind: "point", role: "how", title: "How", text: "The teacher shows a *QR code*. / Students scan it with their phones, / and the app checks the *college ID*.", slide_hint: null, delivery: { pace: "normal", cue: "Point at the screen." } },
    { id: "s3", kind: "closing", role: "close", title: "Close", text: "Attendance in *one minute*, / with no proxies. // Thank you.", slide_hint: null, delivery: { pace: "slow", cue: "Smile." } },
  ],
  questions: [],
  flags: [],
});

const failuresOf = (flow: unknown, previous?: Flow): string[] => {
  const result = validateFlowOutput(flow, limits, previous);
  return result.ok ? [] : result.failures;
};

describe("validateFlowOutput v2 (docs/AI.md §4)", () => {
  it("accepts a well-formed talk", () => {
    expect(failuresOf(talk())).toEqual([]);
  });

  it("accepts both seeded talks", () => {
    for (const file of ["student-talk.json", "demo-talk.json"]) {
      const seed = JSON.parse(fs.readFileSync(new URL(`../seed/${file}`, import.meta.url), "utf8")) as { flow: Flow };
      expect(failuresOf(seed.flow, seed.flow)).toEqual([]);
    }
  });

  it("holds the hook and close to 8–35 words, and other parts to 12–maxPartWords", () => {
    const flow = talk();
    flow.segments[0]!.text = "Too short a hook.";
    flow.segments[1]!.text = `${words(46)}.`;
    flow.segments[2]!.text = `${words(36)}.`;
    expect(failuresOf(flow)).toEqual([
      "Part 1 has 4 words; it must have 8 to 35.",
      "Part 2 has 46 words; it must have 12 to 45.",
      "Part 3 has 36 words; it must have 8 to 35.",
    ]);
  });

  it("limits sentences to maxSentences, without splitting Node.js", () => {
    expect(sentencesOf("We used Node.js and MongoDB. It worked.")).toHaveLength(2);
    const flow = talk();
    flow.segments[1]!.text = "One two three four. Five six seven eight. Nine ten eleven twelve. Thirteen fourteen.";
    expect(failuresOf(flow)).toEqual(["Part 2 has 4 sentences; the most allowed is 3."]);
  });

  it("allows 2 stress marks per sentence and 4 per part", () => {
    const flow = talk();
    flow.segments[1]!.text = "The *teacher* shows a *QR code* now. The *students* scan it with their *phones* today.";
    expect(failuresOf(flow)).toEqual([]);
    flow.segments[1]!.text = "The *teacher* shows a *QR* *code* now and the students scan it with their phones.";
    expect(failuresOf(flow)).toEqual(["Part 2 has a sentence with more than 2 stress marks."]);
    flow.segments[1]!.text = "The *a* *b* shows. The *c* *d* scans. The *e* app checks the ID card now.";
    expect(failuresOf(flow)).toContain("Part 2 has more than 4 stress marks.");
  });

  it("limits slow marks and full pauses to 1 per part, and rejects broken marks", () => {
    const flow = talk();
    flow.segments[1]!.text = "The teacher ~shows~ a code. // Students ~scan~ it with phones. // The app checks it.";
    expect(failuresOf(flow)).toEqual(["Part 2 has more than 1 slow mark.", "Part 2 has more than 1 full pause."]);
    flow.segments[1]!.text = "The teacher shows a *QR code to the class and the students scan it.";
    expect(failuresOf(flow)).toEqual(["Part 2: Stray stress or slow marker."]);
  });

  it("grandfathers parts copied unchanged from the current version, but still parses their marks", () => {
    const previous = talk();
    previous.segments[0]!.text = `${words(40)}.`;
    const next = structuredClone(previous);
    next.segments[2]!.text = "Attendance in one minute, with no proxies at all. Thank you.";
    expect(failuresOf(next, previous)).toEqual([]);
    expect(failuresOf(next)).toEqual(["Part 1 has 40 words; it must have 8 to 35."]);
  });

  it("holds parts the user edited only to valid marks and 1–150 words", () => {
    const flow = talk();
    flow.segments[1] = { ...flow.segments[1]!, text: `${words(100)}.`, edited_by_user: true };
    expect(failuresOf(flow)).toEqual([]);
    flow.segments[1]!.text = `${words(151)}.`;
    expect(failuresOf(flow)).toEqual(["Part 2 has 151 words; the most allowed is 150."]);
  });

  it("requires ids s1, s2, … in order for a new draft", () => {
    const flow = talk();
    flow.segments[1]!.id = "s7";
    expect(failuresOf(flow)).toEqual(["Segment ids must be s1, s2, … in order."]);
  });

  it("reports schema failures", () => {
    const failures = failuresOf({ ...talk(), segments: [] });
    expect(failures.length).toBeGreaterThan(0);
    expect(failures[0]).toMatch(/^Schema:/);
  });
});
