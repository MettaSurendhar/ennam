import { ApiError } from "../lib/errors.js";
import { lengthFailure, missingTerms, nameGuard, numberGuard, talkWords, type DraftChecks } from "./checks.js";
import { buildDraftContext, cleanTerms, sourcesOf, type DraftInput } from "./context.js";
import type { LlmProvider } from "./index.js";
import { DRAFT_JSON_SCHEMA, dropNullQuotes } from "./jsonSchema.js";
import { draftRetryMessage } from "./prompts/draft.js";
import type { Flow } from "./schema.js";
import { validateFlowOutput } from "./validate.js";

export const MAX_ATTEMPTS = 2;

/** LLM_BAD_OUTPUT, with the checks the last answer failed (for the eval; the route shows only the message). */
export class BadDraftError extends ApiError {
  constructor(readonly failures: string[]) {
    super(502, "LLM_BAD_OUTPUT", "The AI returned invalid talk output. Try again.");
  }
}

export type DraftResult = { flow: Flow; checks: DraftChecks; attempts: number };

const MAX_TALK_TERMS = 12;

/** Soft on the last attempt: length and must-say terms only block the first (docs/AI.md §7.2–7.3). */
function softFailures(flow: Flow, input: DraftInput, context: ReturnType<typeof buildDraftContext>): string[] {
  const failures: string[] = [];
  const length = lengthFailure(flow, context.budget);
  // With few facts in the sources, a short talk is right: asking it to be longer invites inventing (K3 manual test).
  const tooShortOnThin = context.thinSources && talkWords(flow) < context.budget.minWords;
  if (length && !tooShortOnThin) failures.push(length);
  const missing = missingTerms(flow, cleanTerms(input.keyTerms));
  if (missing.length) failures.push(`These must-say terms are missing: ${missing.join(", ")}. Use each at least once, exactly as written.`);
  return failures;
}

/**
 * The Draft call (docs/AI.md §2, §7, §8): build the context, call the model, validate and check.
 * A failed hard check gets one retry listing every failure. Provider errors (ApiError) are not retried here.
 */
export async function runDraft(provider: LlmProvider, input: DraftInput): Promise<DraftResult> {
  const context = buildDraftContext(input);
  const mustSay = cleanTerms(input.keyTerms);
  let failures: string[] = [];
  let best: Flow | null = null;
  let attempts = 0;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    attempts = attempt + 1;
    const user = attempt === 0 ? context.user : `${context.user}\n\n${draftRetryMessage(failures)}`;
    let raw: unknown;
    try {
      raw = dropNullQuotes(await provider.generateJson({
        system: context.system, user, schemaHint: context.schemaHint, jsonSchema: { name: "talk", schema: DRAFT_JSON_SCHEMA },
      }));
    } catch (error) {
      if (error instanceof ApiError) throw error;
      failures = ["The answer was not valid JSON."];
      continue;
    }
    const validation = validateFlowOutput(raw, context.budget);
    if (!validation.ok) {
      failures = validation.failures;
      continue;
    }
    best = { ...validation.flow, target_seconds: input.profile.target_seconds };
    failures = softFailures(best, input, context);
    if (failures.length === 0) break;
  }

  if (!best) throw new BadDraftError(failures);

  // The user's must-say terms always show in the Draft checklist, used or not.
  const talkTerms = mustSay.length ? [...new Set([...mustSay, ...(best.key_terms ?? [])])].slice(0, MAX_TALK_TERMS) : best.key_terms;
  const numbers = numberGuard({ ...best, ...(talkTerms ? { key_terms: talkTerms } : {}) }, sourcesOf(input));
  const guarded = nameGuard(numbers.flow, sourcesOf(input));
  return {
    flow: guarded.flow,
    attempts,
    checks: {
      words: talkWords(guarded.flow),
      target_words: context.budget.targetWords,
      missing_terms: missingTerms(guarded.flow, mustSay),
      unverified_numbers: numbers.unverified,
      unverified_names: guarded.unverified,
    },
  };
}
