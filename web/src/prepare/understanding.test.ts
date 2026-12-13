import { describe, expect, it } from "vitest";
import type { Understanding } from "../api/types";
import { answersForDraft, mergeTerms, questionState, titleNote } from "./understanding";

const understood: Understanding = {
  summary: "You want a 90-second project review for professors.",
  title: "QR attendance app: final review",
  key_terms: ["QR attendance", "Flutter"],
  questions: [
    { id: "q1", text: "How much time did it save?", why: "A result." },
    { id: "q2", text: "Who built which part?", why: "Roles." },
    { id: "q3", text: "What do you want from the panel?", why: "An ask." },
  ],
  answers: { q1: " About ten minutes ", q3: "  " },
  skipped: ["q2"],
  current: true,
};

describe("what Ennam understood, on Prepare", () => {
  it("keeps the speaker's terms first and adds Ennam's without duplicates, up to 12", () => {
    expect(mergeTerms(["flutter", "Firebase"], ["QR attendance", "Flutter"])).toEqual(["flutter", "Firebase", "QR attendance"]);
    const twelve = Array.from({ length: 12 }, (_, i) => `t${i}`);
    expect(mergeTerms(twelve, ["one more"])).toHaveLength(12);
  });

  it("sends only answered questions to the draft, with the question's words", () => {
    expect(answersForDraft(understood)).toEqual([{ question: "How much time did it save?", answer: "About ten minutes" }]);
    expect(answersForDraft(null)).toEqual([]);
  });

  it("says which questions are open, answered or skipped", () => {
    expect(understood.questions.map((q) => questionState(understood, q))).toEqual(["answered", "skipped", "open"]);
  });

  it("says Ennam named the talk, or offers its title when the speaker's own name stands", () => {
    expect(titleNote(understood, "QR attendance app: final review")).toEqual({ kind: "named", title: "QR attendance app: final review" });
    expect(titleNote(understood, "My review")).toEqual({ kind: "suggested", title: "QR attendance app: final review" });
    expect(titleNote({ ...understood, title: null }, "My review")).toBeNull();
  });
});
