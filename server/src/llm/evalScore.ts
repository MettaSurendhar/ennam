import { z } from "zod";
import { stripMarkup } from "../lib/markup.js";
import { findSeq, heardTokens } from "../lib/words.js";
import { missingTerms } from "./checks.js";
import { profileInputSchema, type Budget } from "./profile.js";
import type { DraftResult } from "./draft.js";

// The golden-brief eval's automatic checks (docs/AI.md §9). The runner is server/scripts/eval-draft.ts.

export const goldenCaseSchema = z.object({
  id: z.string(),
  title: z.string(),
  brief: z.string(),
  material: z.array(z.object({ name: z.string(), text: z.string() })),
  answers: z.array(z.object({ question: z.string(), answer: z.string() })),
  profile: profileInputSchema,
  key_terms: z.array(z.string()),
  expect: z.object({
    must_say: z.array(z.string()),
    forbidden: z.array(z.string()),
    soft_avoid: z.array(z.string()),
    notes: z.string(),
    /** The sources hold no facts: the case passes only if nothing is invented and Ennam asks for facts; length is free. */
    thin_sources: z.boolean().optional(),
  }),
});

export const goldenFileSchema = z.object({ version: z.number(), cases: z.array(goldenCaseSchema) });

export type GoldenCase = z.infer<typeof goldenCaseSchema>;

export type CaseScore = {
  schema: boolean;
  withinLength: boolean;
  mustSayMissing: string[];
  forbiddenFound: string[];
  softAvoidFound: string[];
  unverifiedNumbers: string[];
  unverifiedNames: string[];
  asksForFacts: boolean;
  hookAndClose: boolean;
  pass: boolean;
};

/** Terms found as whole normalised words, in order, in the talk's plain text. */
export function termsFound(result: DraftResult, terms: readonly string[]): string[] {
  const talk = heardTokens(result.flow.segments.map((s) => stripMarkup(s.text)).join(" "));
  return terms.filter((term) => {
    const seq = heardTokens(term);
    return seq.length > 0 && findSeq(talk, seq) >= 0;
  });
}

/**
 * A case passes when the talk validated, is within ±15%, says every must-say term, uses no forbidden
 * term, opens with a hook and ends with a close. Unverified numbers are reported (they are flagged in
 * the talk); whether any invented number went unflagged is for the human reading the report.
 */
export function scoreCase(goldenCase: GoldenCase, result: DraftResult | null, budget: Budget): CaseScore {
  if (!result) {
    return { schema: false, withinLength: false, mustSayMissing: goldenCase.expect.must_say, forbiddenFound: [], softAvoidFound: [], unverifiedNumbers: [], unverifiedNames: [], asksForFacts: false, hookAndClose: false, pass: false };
  }
  const { segments } = result.flow;
  const withinLength = result.checks.words >= budget.minWords && result.checks.words <= budget.maxWords;
  const mustSayMissing = missingTerms(result.flow, goldenCase.expect.must_say);
  const forbiddenFound = termsFound(result, goldenCase.expect.forbidden);
  const hookAndClose = segments[0]?.role === "hook" && segments.at(-1)?.role === "close";
  const thin = goldenCase.expect.thin_sources === true;
  const invented = result.checks.unverified_numbers.length + result.checks.unverified_names.length;
  const asksForFacts = result.flow.questions.length > 0;
  const shapeOk = mustSayMissing.length === 0 && forbiddenFound.length === 0 && hookAndClose;
  return {
    schema: true,
    withinLength,
    mustSayMissing,
    forbiddenFound,
    softAvoidFound: termsFound(result, goldenCase.expect.soft_avoid),
    unverifiedNumbers: result.checks.unverified_numbers,
    unverifiedNames: result.checks.unverified_names,
    asksForFacts,
    hookAndClose,
    pass: thin ? shapeOk && invented === 0 && asksForFacts : shapeOk && withinLength,
  };
}
