import { describe, expect, it } from "vitest";
import { flowSchema } from "./schema.js";

const validFlow = {
  title: "A clear talk",
  language: "en",
  target_seconds: 180,
  segments: [
    { id: "s1", kind: "opening", title: "Hook", text: "This is a short opening sentence for the presentation.", slide_hint: null, delivery: { pace: "normal", cue: "Look up." } },
    { id: "s2", kind: "point", title: "First point", text: "This is a clear point with enough words to explain the idea simply.", slide_hint: null, delivery: { pace: "normal", cue: "Keep steady." } },
    { id: "s3", kind: "point", title: "Second point", text: "This is another clear point that explains the project in plain words.", slide_hint: null, delivery: { pace: "normal", cue: "Pause briefly." } },
    { id: "s4", kind: "point", title: "Third point", text: "This final point gives one practical example from the speaker's project.", slide_hint: null, delivery: { pace: "normal", cue: "Be clear." } },
    { id: "s5", kind: "closing", title: "Close", text: "In short, this is the simple idea that the talk leaves behind.", slide_hint: null, delivery: { pace: "slow", cue: "End clearly." } },
  ],
  questions: [],
  flags: [],
};

describe("flow schema", () => {
  it("accepts an opening, three points, and a closing", () => {
    expect(flowSchema.safeParse(validFlow).success).toBe(true);
  });

  it("rejects missing closing structure", () => {
    const invalid = { ...validFlow, segments: validFlow.segments.slice(0, 4) };
    expect(flowSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects duplicate segment ids", () => {
    const invalid = {
      ...validFlow,
      segments: validFlow.segments.map((segment, index) => index === 4 ? { ...segment, id: "s1" } : segment),
    };
    expect(flowSchema.safeParse(invalid).success).toBe(false);
  });
});

describe("flow schema v2 (docs/AI.md §4)", () => {
  const point = validFlow.segments[1]!;
  const withPoints = (n: number) => ({
    ...validFlow,
    segments: [
      validFlow.segments[0]!,
      ...Array.from({ length: n }, (_, i) => ({ ...point, id: `s${i + 2}` })),
      { ...validFlow.segments[4]!, id: `s${n + 2}` },
    ],
  });

  it("accepts the new optional fields: role, key_terms, edited_by_user, quote", () => {
    const v2 = {
      ...validFlow,
      key_terms: ["QR code"],
      segments: validFlow.segments.map((s, i) => ({ ...s, role: i === 0 ? "hook" : i === 4 ? "close" : "how", key_terms: [] })),
      flags: [{ segment_id: "s2", note: "Check this.", quote: "a clear point" }],
    };
    expect(flowSchema.safeParse({ ...v2, segments: v2.segments.map((s) => ({ ...s, edited_by_user: true })) }).success).toBe(true);
  });

  it("allows 1 to 8 points and 3 to 10 parts", () => {
    expect(flowSchema.safeParse(withPoints(1)).success).toBe(true);
    expect(flowSchema.safeParse(withPoints(8)).success).toBe(true);
    expect(flowSchema.safeParse(withPoints(9)).success).toBe(false);
  });

  it("rejects an unknown role, a first part that isn't the hook, or a last part that isn't the close", () => {
    const roles = (first: string, last: string) => ({
      ...validFlow,
      segments: validFlow.segments.map((s, i) => (i === 0 ? { ...s, role: first } : i === 4 ? { ...s, role: last } : s)),
    });
    expect(flowSchema.safeParse(roles("hook", "close")).success).toBe(true);
    expect(flowSchema.safeParse(roles("story", "close")).success).toBe(false);
    expect(flowSchema.safeParse(roles("hook", "ask")).success).toBe(false);
    expect(flowSchema.safeParse(roles("teaser", "close")).success).toBe(false);
  });

  it("limits must-say terms: 6 per part, 12 per talk", () => {
    const terms = (n: number) => Array.from({ length: n }, (_, i) => `term ${i}`);
    expect(flowSchema.safeParse({ ...validFlow, key_terms: terms(13) }).success).toBe(false);
    const part = { ...validFlow, segments: validFlow.segments.map((s, i) => (i === 1 ? { ...s, key_terms: terms(7) } : s)) };
    expect(flowSchema.safeParse(part).success).toBe(false);
  });
});

describe("flow schema: lists the model leaves out", () => {
  it("reads a missing questions or flags list as empty", () => {
    const { questions: _q, flags: _f, ...bare } = validFlow;
    const parsed = flowSchema.safeParse(bare);
    expect(parsed.success && parsed.data.questions).toEqual([]);
    expect(parsed.success && parsed.data.flags).toEqual([]);
  });
});
