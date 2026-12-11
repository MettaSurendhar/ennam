import { describe, expect, it } from "vitest";
import { ApiError } from "../lib/errors.js";
import type { LlmArgs, LlmProvider } from "./index.js";
import { checkTitle, cleanQuestions, keepFoundTerms, runUnderstand, UNDERSTAND_JSON_SCHEMA } from "./understand.js";

const BRIEF = "Final review ku oru one and half minute talk venum, professors munnadi. Namma QR attendance app pathi. "
  + "Flutter la build panninom, Firebase backend. 60 students class la test panninom.";

const goodAnswer = {
  summary: "You want a 90-second project review for professors about your QR attendance app.",
  title: "“QR attendance app: final review.”",
  profile: {
    talk_type: "project_review", audience: "professors", speaker_role: "final-year student", field: "computer science",
    level: "intermediate", jargon: "technical", target_seconds: 90, hook_style: "auto",
  },
  key_terms: ["QR attendance", "Flutter", "Firebase", "60 students", "TensorFlow", "flutter"],
  questions: [
    { id: "a", text: "How much time did the app save per class?", why: "The result makes the review land." },
    { id: "b", text: "Who built which part?", why: "Professors ask about roles." },
    { id: "c", text: "What do you want from the panel?", why: "A clear ask." },
    { id: "d", text: "A fourth question?", why: "Too many." },
  ],
};

function provider(answers: unknown[]): LlmProvider & { calls: LlmArgs[] } {
  const calls: LlmArgs[] = [];
  return {
    calls,
    generateJson: async (args) => {
      calls.push(args);
      const next = answers[calls.length - 1];
      if (next instanceof Error) throw next;
      return next;
    },
  };
}

describe("Understand (K2)", () => {
  it("reads Kavya's brief into a summary, a title, the profile, found terms and at most 3 questions", async () => {
    const llm = provider([goodAnswer]);
    const result = await runUnderstand(llm, { brief: BRIEF, materials: [] });
    expect(result.summary).toMatch(/^You want/);
    expect(result.title).toBe("QR attendance app: final review");
    expect(result.profile).toMatchObject({ talk_type: "project_review", audience: "professors", jargon: "technical", target_seconds: 90 });
    expect(result.key_terms).toEqual(["QR attendance", "Flutter", "Firebase", "60 students"]);
    expect(result.questions.map((q) => q.id)).toEqual(["q1", "q2", "q3"]);
    expect(llm.calls).toHaveLength(1);
    expect(llm.calls[0]!.jsonSchema?.schema).toBe(UNDERSTAND_JSON_SCHEMA);
    // The brief goes in the user message as data, never in the system prompt.
    expect(llm.calls[0]!.system).not.toContain("Flutter");
    expect(JSON.parse(llm.calls[0]!.user)).toEqual({ brief: BRIEF, material: [] });
  });

  it("finds terms in the material too, and sends the material within its budget", async () => {
    const llm = provider([{ ...goodAnswer, key_terms: ["OpenCV", "Flutter"] }]);
    const result = await runUnderstand(llm, { brief: BRIEF, materials: [{ name: "report.pdf", text: "We used OpenCV for the QR scan." }] });
    expect(result.key_terms).toEqual(["OpenCV", "Flutter"]);
    expect(JSON.parse(llm.calls[0]!.user).material).toEqual([{ name: "report.pdf", text: "We used OpenCV for the QR scan.", truncated: false }]);
  });

  it("clamps the length and turns unknown values into the defaults", async () => {
    const llm = provider([{ ...goodAnswer, profile: { ...goodAnswer.profile, talk_type: "viva", level: "guru", target_seconds: 1200 } }]);
    const result = await runUnderstand(llm, { brief: BRIEF, materials: [] });
    expect(result.profile).toMatchObject({ talk_type: "other", level: "intermediate", target_seconds: 300 });
  });

  it("retries once with the failure, then gives LLM_BAD_OUTPUT", async () => {
    const twice = provider([{ nonsense: true }, { summary: "" }]);
    await expect(runUnderstand(twice, { brief: BRIEF, materials: [] })).rejects.toMatchObject({ code: "LLM_BAD_OUTPUT" });
    expect(twice.calls).toHaveLength(2);
    expect(twice.calls[1]!.user).toContain("failed these checks");

    const second = provider([{ nonsense: true }, goodAnswer]);
    expect((await runUnderstand(second, { brief: BRIEF, materials: [] })).title).toBe("QR attendance app: final review");
  });

  it("passes provider errors on, so a busy AI shows as busy", async () => {
    const busy = provider([new ApiError(503, "PROVIDER_BUSY", "busy")]);
    await expect(runUnderstand(busy, { brief: BRIEF, materials: [] })).rejects.toMatchObject({ code: "PROVIDER_BUSY" });
    expect(busy.calls).toHaveLength(1);
  });
});

describe("the Understand checks (AI.md §7.6)", () => {
  it("keeps a term only when it's in the sources, ignoring case and spaces", () => {
    expect(keepFoundTerms(["qr Attendance", "Firebase", "Kubernetes", "QRattendance"], [BRIEF])).toEqual(["qr Attendance", "Firebase"]);
  });

  it("drops a title with a number the sources don't have, and cuts a long one to 8 words", () => {
    expect(checkTitle("QR attendance for 500 students", [BRIEF])).toBeNull();
    expect(checkTitle("QR attendance for 60 students", [BRIEF])).toBe("QR attendance for 60 students");
    expect(checkTitle("How our QR attendance app saves class time every single day", [BRIEF])).toBe("How our QR attendance app saves class time");
    expect(checkTitle("  \"\" ", [BRIEF])).toBeNull();
  });

  it("numbers the questions q1 to q3 and drops empty ones", () => {
    expect(cleanQuestions([{ text: " ", why: "" }, { text: "What result?", why: "" }])).toEqual([{ id: "q1", text: "What result?", why: "" }]);
  });
});
