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
