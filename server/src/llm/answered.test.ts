import { describe, expect, it } from "vitest";
import { runFix } from "./fix.js";
import type { LlmArgs, LlmProvider } from "./index.js";
import { budgetFor, PRESETS } from "./profile.js";
import type { Flow } from "./schema.js";
import { answeredQuestion, resolveTargets } from "./scope.js";

// K2: a "Check before presenting" question answered through Fix (AI.md §6.3) names no part, but the fact
// may go wherever it fits; afterwards the question leaves the talk's list.

const QUESTION = "How much time did the app save per class?";
const INSTRUCTION = `The speaker answered "${QUESTION}": "About ten minutes every class". Use this fact where it fits best. Change nothing else.`;

const talk = (): Flow => ({
  title: "QR attendance",
  language: "en",
  target_seconds: 60,
  segments: [
    { id: "s1", kind: "opening", role: "hook", title: "Opening", text: "Roll call wastes the start of every class.", slide_hint: null, delivery: { pace: "normal", cue: "Steady." } },
    { id: "s2", kind: "point", role: "proof", title: "Results", text: "We tested the app with sixty students in one class.", slide_hint: null, delivery: { pace: "normal", cue: "Steady." } },
    { id: "s3", kind: "closing", role: "close", title: "Closing", text: "That is our app. Thank you.", slide_hint: null, delivery: { pace: "normal", cue: "Steady." } },
  ],
  questions: [QUESTION, "Who built which part?"],
  flags: [],
});

describe("an answered question, through Fix", () => {
  it("is about the whole talk, not 'Which part?'", () => {
    expect(answeredQuestion(INSTRUCTION)).toBe(QUESTION);
    expect(resolveTargets(INSTRUCTION, talk(), null)).toEqual({ kind: "whole", structure: false });
    expect(answeredQuestion("Make the opening a question")).toBeNull();
  });

  it("puts the fact where the model chose, keeps the other parts, and drops the answered question", async () => {
    const calls: LlmArgs[] = [];
    const flow = talk();
    const provider: LlmProvider = {
      generateJson: async (args) => {
        calls.push(args);
        return {
          flow: { ...flow, segments: flow.segments.map((s) => (s.id === "s2" ? { ...s, text: "We tested the app with sixty students, and it saved about ten minutes every class." } : s)) },
          summary: "The results part now says it saved ten minutes a class.",
          question: null,
        };
      },
    };
    const result = await runFix(provider, {
      instruction: INSTRUCTION, segmentId: null, flow, brief: "Sixty students class la test panninom.", answers: [],
      targetSeconds: 60, budget: budgetFor(60, PRESETS.project_review.structure), sources: [], mustSay: [],
    });
    expect(result.kind).toBe("changed");
    if (result.kind !== "changed") return;
    expect(result.changed).toEqual(["s2"]);
    expect(result.flow.segments[0]).toEqual(flow.segments[0]);
    expect(result.flow.questions).toEqual(["Who built which part?"]);
    // "ten minutes" came from the speaker's answer, so it isn't flagged.
    expect(result.checks.unverified_numbers).toEqual([]);
    expect(calls).toHaveLength(1);
  });
});
