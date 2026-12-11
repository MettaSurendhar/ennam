import type { Flow, Segment } from "./schema.js";

// The scope guard (docs/AI.md §7.5): code decides which parts a fix may change, before and after the model.

/** `parts`: only these ids may change. `whole`: any part may. `structure`: parts may also be added or removed. */
export type Scope = { kind: "parts"; ids: string[] } | { kind: "whole"; structure: boolean } | { kind: "ask" };

export const WHICH_PART = "Which part should I change? You can tap a part's Fix button.";

const FIRST = /\b(opening|intro|introduction|hook|start|beginning|first part|aarambam|arambam|shuruaat|shuru)\b|தொடக்கம்|शुरुआत/i;
const LAST = /\b(close|closing|ending|conclusion|conclude|last part|mudivu|mudivula|aakhri|akhri)\b|முடிவு|आखिरी/i;
const WHOLE = /\b(shorter|longer|simpler|simple|easier|formal|casual|friendly|tone|time|seconds?|minutes?|every part|all parts|all the parts|whole|entire|overall|full|full-a|throughout|everywhere|grammar|faster|slower)\b/i;
const STRUCTURE = /\b(add|new|another|extra|remove|delete|drop|merge|split)\b.{0,30}\b(part|point|section)\b/i;
const NUMBERED = /\b(?:part|point|section)\s*(\d{1,2})\b|\b(\d{1,2})(?:st|nd|rd|th)\s+(?:part|point)\b/gi;
const SPOKEN_ORDINALS: [RegExp, number][] = [
  [/\b(onnavadhu|onnaavathu|mudhal)\b/i, 1],
  [/\b(rendavadhu|rendaavathu|irandaavadhu)\b/i, 2],
  [/\b(moonavadhu|moonaavathu|moonavathu)\b/i, 3],
  [/\b(naalavadhu|naalaavathu|nalavathu)\b/i, 4],
  [/\b(anjavadhu|anjaavathu|ainthavathu)\b/i, 5],
  [/\b(aaravadhu|aaraavathu)\b/i, 6],
  // Hinglish and Hindi: only the "-a" forms, since "pehle" also means "before" and "dusre" "others".
  [/\b(pehla|pahla|pehli)\b|पहला/i, 1],
  [/\b(doosra|dusra)\b|दूसरा/i, 2],
  [/\b(teesra|tisra)\b|तीसरा/i, 3],
  [/\b(chautha|chotha)\b|चौथा/i, 4],
  [/\b(paanchva|panchva|paanchvan)\b|पांचवां|पाँचवाँ/i, 5],
];

/** An answered "Check before presenting" question (AI.md §6.3): the speaker gives a fact, and it may go in any part. */
const ANSWERED = /^The speaker answered "(.+?)": "/s;

export const answeredQuestion = (instruction: string): string | null => ANSWERED.exec(instruction)?.[1] ?? null;

/** Once answered, the question leaves the talk's "To confirm" list. */
export function dropAnswered(flow: Flow, instruction: string): Flow {
  const question = answeredQuestion(instruction);
  return question === null ? flow : { ...flow, questions: flow.questions.filter((q) => q !== question) };
}

const squash = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Parts named by title ("internship story"), else by role ("the proof"), as whole words. A title is more precise. */
function namedParts(instruction: string, segments: readonly Segment[]): string[] {
  const said = ` ${squash(instruction)} `;
  const byTitle = segments.filter((s) => squash(s.title).length >= 4 && said.includes(` ${squash(s.title)} `));
  const byRole = segments.filter((s) => s.role !== undefined && !["point", "close", "hook"].includes(s.role) && said.includes(` ${s.role} `));
  return (byTitle.length ? byTitle : byRole).map((s) => s.id);
}

/** Decides which parts may change (AI.md §7.5, step 1). Pure. */
export function resolveTargets(instruction: string, flow: Flow, segmentId: string | null): Scope {
  const segments = flow.segments;
  if (segmentId) return { kind: "parts", ids: [segmentId] };
  if (answeredQuestion(instruction) !== null) return { kind: "whole", structure: false };
  if (STRUCTURE.test(instruction)) return { kind: "whole", structure: true };

  const ids = new Set<string>();
  if (FIRST.test(instruction) && segments[0]) ids.add(segments[0].id);
  if (LAST.test(instruction) && segments.at(-1)) ids.add(segments.at(-1)!.id);
  for (const match of instruction.matchAll(NUMBERED)) {
    const part = segments[Number(match[1] ?? match[2]) - 1];
    if (part) ids.add(part.id);
  }
  for (const [pattern, n] of SPOKEN_ORDINALS) {
    const part = segments[n - 1];
    if (part && pattern.test(instruction)) ids.add(part.id);
  }
  namedParts(instruction, segments).forEach((id) => ids.add(id));

  if (ids.size) return { kind: "parts", ids: segments.map((s) => s.id).filter((id) => ids.has(id)) };
  if (WHOLE.test(instruction)) return { kind: "whole", structure: false };
  return { kind: "ask" };
}

export const allowedIds = (scope: Scope, flow: Flow): string[] =>
  scope.kind === "parts" ? scope.ids : flow.segments.map((s) => s.id);

/**
 * Builds the result from the current talk (step 2): only allowed parts come from the model, keeping their id,
 * kind and role; every other part, and the talk's title and terms, are copied from the current version.
 * A structure change takes the model's parts as they are.
 */
export function applyScope(current: Flow, proposed: Flow, scope: Scope): Flow {
  if (scope.kind === "whole" && scope.structure) return { ...proposed, title: current.title };
  const allowed = new Set(allowedIds(scope, current));
  const segments = current.segments.map((before) => {
    const after = proposed.segments.find((s) => s.id === before.id);
    if (!allowed.has(before.id) || !after) return before;
    const { edited_by_user: _old, ...rest } = after;
    return { ...rest, id: before.id, kind: before.kind, ...(before.role ? { role: before.role } : {}) };
  });
  const keptFlags = current.flags.filter((f) => !allowed.has(f.segment_id));
  const newFlags = proposed.flags.filter((f) => allowed.has(f.segment_id));
  return { ...current, segments, flags: [...keptFlags, ...newFlags].slice(0, 20) };
}

const sameSegment = (a: Segment, b: Segment): boolean =>
  a.text === b.text && a.title === b.title && a.delivery.cue === b.delivery.cue && a.delivery.pace === b.delivery.pace;

/**
 * The parts that differ from the current talk (step 3), compared by id: text, title, cue and pace.
 * After a structure change, a removed part leaves its neighbours as the changed ones if nothing else moved.
 */
export function changedIds(current: Flow, next: Flow): string[] {
  const changed = next.segments.filter((after) => {
    const before = current.segments.find((s) => s.id === after.id);
    return !before || !sameSegment(before, after);
  }).map((s) => s.id);
  if (changed.length || next.segments.length === current.segments.length) return changed;
  return next.segments.map((s) => s.id);
}
