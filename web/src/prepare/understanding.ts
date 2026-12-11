import type { Question, Understanding } from "../api/types";
import { addTerm } from "../lib/profile";

// What Ennam understood (K2), as Prepare uses it. Pure, so it's tested without a screen.

/** The speaker's own terms first, then Ennam's, without duplicates and within the limit. */
export const mergeTerms = (mine: readonly string[], found: readonly string[]): string[] =>
  found.reduce<string[]>((terms, term) => addTerm(terms, term), [...mine]);

/** The answered questions, as the draft takes them (AI.md §6.3). */
export const answersForDraft = (u: Understanding | null | undefined): { question: string; answer: string }[] =>
  (u?.questions ?? []).flatMap((q) => (u?.answers[q.id]?.trim() ? [{ question: q.text, answer: u.answers[q.id]!.trim() }] : []));

export type QuestionState = "open" | "answered" | "skipped";

export const questionState = (u: Understanding, q: Question): QuestionState =>
  u.answers[q.id]?.trim() ? "answered" : u.skipped.includes(q.id) ? "skipped" : "open";

/** "Ennam named it" once it's the talk's name; "Use this title" while the speaker's own name stands. */
export function titleNote(u: Understanding, currentTitle: string): { kind: "named" | "suggested"; title: string } | null {
  if (!u.title) return null;
  return { kind: u.title === currentTitle ? "named" : "suggested", title: u.title };
}
