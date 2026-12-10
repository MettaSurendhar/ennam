import { validateMarkup } from "../lib/markup.js";
import { flowSchema, type Flow, type Segment } from "./schema.js";

export type PartLimits = { maxPartWords: number; maxSentences: number };

export type Validation = { ok: true; flow: Flow } | { ok: false; failures: string[] };

const STRESS = /\*[^*~]+\*/g;
const count = (text: string, pattern: RegExp): number => (text.match(pattern) ?? []).length;
const words = (plain: string): number => plain.split(/\s+/).filter(Boolean).length;

/** Sentences end in . ! or ? before a space or the end, so "Node.js" is not two sentences. */
export function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => /[a-z0-9]/i.test(s));
}

function partFailures(segment: Segment, n: number, limits: PartLimits, written: boolean): string[] {
  const markup = validateMarkup(segment.text);
  if (!markup.ok) return [`Part ${n}: ${markup.error}`];
  const failures: string[] = [];
  const wordCount = words(markup.plainText);

  if (segment.edited_by_user) {
    if (wordCount > 150) failures.push(`Part ${n} has ${wordCount} words; the most allowed is 150.`);
    return failures;
  }
  if (!written) return failures;

  if (count(segment.text, /~[^*~]+~/g) > 1) failures.push(`Part ${n} has more than 1 slow mark.`);
  if (count(segment.text, /\/\//g) > 1) failures.push(`Part ${n} has more than 1 full pause.`);
  const edge = segment.kind !== "point";
  const [min, max] = edge ? [8, 35] : [12, limits.maxPartWords];
  if (wordCount < min || wordCount > max) failures.push(`Part ${n} has ${wordCount} words; it must have ${min} to ${max}.`);
  const sentences = sentencesOf(markup.plainText).length;
  if (sentences > limits.maxSentences) failures.push(`Part ${n} has ${sentences} sentences; the most allowed is ${limits.maxSentences}.`);
  if (count(segment.text, STRESS) > 4) failures.push(`Part ${n} has more than 4 stress marks.`);
  if (sentencesOf(segment.text).some((s) => count(s, STRESS) > 2)) failures.push(`Part ${n} has a sentence with more than 2 stress marks.`);
  return failures;
}

/**
 * Validates a talk the AI wrote (docs/AI.md §4, §7.1). Only parts written in this call are held to the
 * length limits: a part whose text is unchanged from `previous` is grandfathered, and a part the user
 * edited needs only valid marks and 1–150 words. Marks must parse in every part.
 * With no `previous` (a new draft), ids must run s1, s2, … in order.
 */
export function validateFlowOutput(value: unknown, limits: PartLimits, previous?: Flow): Validation {
  const parsed = flowSchema.safeParse(value);
  if (!parsed.success) {
    return { ok: false, failures: parsed.error.issues.map((issue) => `Schema: ${issue.path.join(".") || "talk"}: ${issue.message}`) };
  }
  const flow = parsed.data;
  const failures: string[] = [];
  if (!previous && flow.segments.some((s, i) => s.id !== `s${i + 1}`)) failures.push("Segment ids must be s1, s2, … in order.");

  flow.segments.forEach((segment, i) => {
    const before = previous?.segments.find((s) => s.id === segment.id);
    const written = !before || before.text !== segment.text;
    failures.push(...partFailures(segment, i + 1, limits, written));
  });
  return failures.length ? { ok: false, failures } : { ok: true, flow };
}
