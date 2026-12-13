import { z } from "zod";
import { ApiError } from "../lib/errors.js";
import { quoteStillIn } from "../lib/flowEdits.js";
import { missingTerms, nameGuard, numberGuard, talkWords, type DraftChecks } from "./checks.js";
import type { LlmProvider } from "./index.js";
import { DRAFT_JSON_SCHEMA, dropNullQuotes } from "./jsonSchema.js";
import type { Budget } from "./profile.js";
import { draftRetryMessage } from "./prompts/draft.js";
import { FIX_SYSTEM_PROMPT, fixSchemaHint, fixUserMessage, unchangedMessage, type FixMessageInput } from "./prompts/revise.js";
import { flowSchema, segmentSchema, type Flow } from "./schema.js";
import { allowedIds, applyScope, changedIds, dropAnswered, resolveTargets, WHICH_PART, type Scope } from "./scope.js";
import { validateFlowOutput } from "./validate.js";

// The Fix call (docs/AI.md §6.2, §7.5): scope first, then the model, then code builds and checks the result.

export const COULD_NOT = "I couldn't make that change. Can you say it another way?";

export type FixInput = FixMessageInput & {
  budget: Budget;
  /** Everything a fact may come from besides the brief and answers: material, must-say terms, profile. */
  sources: readonly string[];
  mustSay: readonly string[];
};

export type FixResult =
  | { kind: "ask"; ask: string }
  | { kind: "changed"; flow: Flow; summary: string; changed: string[]; checks: DraftChecks };

export class BadFixError extends ApiError {
  constructor(readonly failures: string[]) {
    super(502, "LLM_BAD_OUTPUT", "Ennam couldn't make that change this time. Try again, or say it another way.");
  }
}

const FIX_JSON_SCHEMA = {
  type: "object",
  properties: { flow: DRAFT_JSON_SCHEMA, summary: { type: "string" }, question: { type: ["string", "null"] } },
  required: ["flow", "summary", "question"],
  additionalProperties: false,
};

const envelopeSchema = z.object({
  flow: z.unknown(),
  summary: z.string().trim().transform((s) => s.slice(0, 120)).catch(""),
  question: z.string().trim().max(300).nullable().catch(null).transform((q) => q || null),
});

/**
 * The model's talk, as far as the allowed parts need it: each part is parsed on its own, so a slip in a part
 * code will copy from the current talk anyway can't fail the fix. A structure change needs the whole talk.
 */
function proposedFlow(raw: unknown, current: Flow, scope: Scope): { flow: Flow } | { failures: string[] } {
  if (scope.kind === "whole" && scope.structure) {
    const parsed = flowSchema.safeParse(dropNullQuotes(raw));
    return parsed.success ? { flow: parsed.data } : { failures: parsed.error.issues.map((i) => `Schema: flow.${i.path.join(".")}: ${i.message}`) };
  }
  const allowed = new Set(allowedIds(scope, current));
  const value = dropNullQuotes(raw) as { segments?: unknown; flags?: unknown };
  const candidates = Array.isArray(value?.segments) ? value.segments : [];
  const failures: string[] = [];
  const segments = candidates.flatMap((candidate) => {
    const parsed = segmentSchema.safeParse(candidate);
    if (parsed.success) return [parsed.data];
    const id = (candidate as { id?: unknown })?.id;
    if (typeof id === "string" && allowed.has(id)) failures.push(...parsed.error.issues.map((i) => `Schema: part ${id}: ${i.path.join(".")}: ${i.message}`));
    return [];
  });
  const flags = flowSchema.shape.flags.safeParse(value?.flags);
  if (failures.length) return { failures };
  return { flow: { ...current, segments, flags: flags.success ? flags.data : [] } };
}

/**
 * A flag the model carried over onto a changed part goes once the words it quotes are gone ("React Native"
 * fixed to "React"), as after a hand edit; the guards below then flag whatever the new words still need.
 */
export function dropStaleFlags(before: Flow, after: Flow, changed: readonly string[]): Flow {
  const carried = (f: Flow["flags"][number]) => before.flags.some((b) => b.segment_id === f.segment_id && b.note === f.note);
  const textOf = (id: string) => after.segments.find((s) => s.id === id)?.text ?? "";
  return {
    ...after,
    flags: after.flags.filter((f) => !changed.includes(f.segment_id) || !carried(f) || f.quote === undefined || quoteStillIn(textOf(f.segment_id), f.quote)),
  };
}

/** Number and name guards on the changed parts only: the rest keep the flags they had (AI.md §7.4, §7.4b). */
function guard(flow: Flow, changed: readonly string[], sources: readonly string[]): { flow: Flow; numbers: string[]; names: string[] } {
  const only: Flow = { ...flow, segments: flow.segments.filter((s) => changed.includes(s.id)), flags: flow.flags };
  const numbers = numberGuard(only, sources);
  const names = nameGuard(numbers.flow, sources);
  return { flow: { ...flow, flags: names.flow.flags }, numbers: numbers.unverified, names: names.unverified };
}

const partNumbers = (flow: Flow, ids: readonly string[]): number[] =>
  ids.map((id) => flow.segments.findIndex((s) => s.id === id) + 1).filter((n) => n > 0);

export async function runFix(provider: LlmProvider, input: FixInput): Promise<FixResult> {
  const current = input.flow;
  const scope = resolveTargets(input.instruction, current, input.segmentId);
  if (scope.kind === "ask") return { kind: "ask", ask: WHICH_PART };
  // The instruction is the speaker's own words, so a fact in it counts as given.
  const sources = [input.instruction, input.brief, ...input.answers.map((a) => a.answer), ...input.sources];
  const allowed = allowedIds(scope, current);
  const segmentId = scope.kind === "parts" && scope.ids.length === 1 ? scope.ids[0]! : input.segmentId;
  const user = fixUserMessage({ ...input, segmentId });
  let failures: string[] = [];
  let unchanged = false;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let raw: unknown;
    try {
      raw = await provider.generateJson({
        system: FIX_SYSTEM_PROMPT,
        user: attempt === 0 ? user : `${user}\n\n${draftRetryMessage(failures)}`,
        schemaHint: fixSchemaHint(current),
        jsonSchema: { name: "fix", schema: FIX_JSON_SCHEMA },
      });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      failures = ["The answer was not valid JSON."];
      continue;
    }
    const envelope = envelopeSchema.safeParse(raw);
    if (!envelope.success) {
      failures = ['Answer with {"flow": …, "summary": "…", "question": null}.'];
      continue;
    }
    const proposed = proposedFlow(envelope.data.flow, current, scope);
    if ("failures" in proposed) {
      failures = proposed.failures;
      continue;
    }
    const next = applyScope(current, proposed.flow, scope);
    const changed = changedIds(current, next);
    if (!changed.length) {
      if (envelope.data.question) return { kind: "ask", ask: envelope.data.question };
      unchanged = true;
      failures = [unchangedMessage(partNumbers(current, allowed))];
      continue;
    }
    unchanged = false;
    const validation = validateFlowOutput(next, input.budget, current);
    if (!validation.ok) {
      failures = validation.failures;
      continue;
    }
    const guarded = guard(dropStaleFlags(current, dropAnswered(validation.flow, input.instruction), changed), changed, sources);
    return {
      kind: "changed",
      flow: guarded.flow,
      summary: envelope.data.summary || "Ennam changed the talk.",
      changed,
      checks: {
        words: talkWords(guarded.flow),
        target_words: input.budget.targetWords,
        missing_terms: missingTerms(guarded.flow, input.mustSay),
        unverified_numbers: guarded.numbers,
        unverified_names: guarded.names,
      },
    };
  }
  if (unchanged) return { kind: "ask", ask: COULD_NOT };
  throw new BadFixError(failures);
}
