import { z } from "zod";
import { ApiError } from "../lib/errors.js";
import { squash, unsupportedNumbers } from "./checks.js";
import { fitMaterial, MAX_BRIEF_CHARS, MAX_KEY_TERMS, type Material } from "./context.js";
import type { LlmProvider } from "./index.js";
import { HOOK_STYLES, JARGONS, LEVELS, TALK_TYPES, cleanText, clampSeconds, resolveProfile, type TalkProfile } from "./profile.js";
import { draftRetryMessage } from "./prompts/draft.js";
import { UNDERSTAND_SYSTEM_PROMPT, understandSchemaHint, understandUserMessage } from "./prompts/understand.js";

// The Understand call (K2, docs/AI.md §6.3 and §7.6): what talk the speaker needs, before any drafting.

export const MAX_QUESTIONS = 3;
export const MAX_TITLE_WORDS = 8;
const MAX_ATTEMPTS = 2;

export type Question = { id: string; text: string; why: string };
export type Understanding = {
  summary: string;
  /** Null when the model's title didn't pass the checks: the talk keeps its name. */
  title: string | null;
  profile: TalkProfile;
  key_terms: string[];
  questions: Question[];
};

type JsonSchema = Record<string, unknown>;
const object = (properties: Record<string, JsonSchema>): JsonSchema => ({
  type: "object", properties, required: Object.keys(properties), additionalProperties: false,
});

/** For strict structured outputs, as the Draft schema (jsonSchema.ts). */
export const UNDERSTAND_JSON_SCHEMA: JsonSchema = object({
  summary: { type: "string" },
  title: { type: "string" },
  profile: object({
    talk_type: { type: "string", enum: [...TALK_TYPES] },
    audience: { type: "string" },
    speaker_role: { type: "string" },
    field: { type: "string" },
    level: { type: "string", enum: [...LEVELS] },
    jargon: { type: "string", enum: [...JARGONS] },
    target_seconds: { type: "integer" },
    hook_style: { type: "string", enum: [...HOOK_STYLES] },
  }),
  key_terms: { type: "array", items: { type: "string" } },
  questions: { type: "array", items: object({ id: { type: "string" }, text: { type: "string" }, why: { type: "string" } }) },
});

// Unknown enum values become the defaults (§7.6); only a missing shape fails.
const answerSchema = z.object({
  summary: z.string().transform((v) => cleanText(v, 300)).pipe(z.string().min(1)),
  title: z.string().catch(""),
  profile: z.object({
    talk_type: z.enum(TALK_TYPES).catch("other"),
    audience: z.string().catch(""),
    speaker_role: z.string().catch(""),
    field: z.string().catch(""),
    level: z.enum(LEVELS).catch("intermediate"),
    jargon: z.enum(JARGONS).catch("plain"),
    target_seconds: z.number().catch(120).transform(clampSeconds),
    hook_style: z.enum(HOOK_STYLES).catch("auto"),
  }),
  key_terms: z.array(z.string()).catch([]),
  questions: z.array(z.object({ id: z.string().catch(""), text: z.string(), why: z.string().catch("") })).catch([]),
});

const words = (text: string): string[] => text.split(" ").filter(Boolean);

/** A key term stays only if it's in the brief or material, squashed (§7.6). Duplicates go; at most 8. */
export function keepFoundTerms(terms: readonly string[], sources: readonly string[]): string[] {
  const known = squash(sources.join(" "));
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const term of terms) {
    const value = cleanText(term, 60);
    const key = squash(value);
    if (!key || seen.has(key) || !known.includes(key)) continue;
    seen.add(key);
    kept.push(value);
  }
  return kept.slice(0, MAX_KEY_TERMS);
}

/** The talk's new name, or null: no quotes, at most 8 words, and no number the sources don't have. */
export function checkTitle(title: string, sources: readonly string[]): string | null {
  const clean = cleanText(title.replace(/["“”«»]/g, ""), 120).replace(/^['‘’]+|['‘’]+$/g, "").replace(/[.\s]+$/, "");
  if (!clean || unsupportedNumbers(clean, sources).length) return null;
  return words(clean).slice(0, MAX_TITLE_WORDS).join(" ").slice(0, 80);
}

/** At most 3, each with text, ids q1, q2, q3 in order. */
export function cleanQuestions(questions: readonly { text: string; why: string }[]): Question[] {
  return questions
    .map((q) => ({ text: cleanText(q.text, 200), why: cleanText(q.why, 120) }))
    .filter((q) => q.text)
    .slice(0, MAX_QUESTIONS)
    .map((q, i) => ({ id: `q${i + 1}`, ...q }));
}

export async function runUnderstand(provider: LlmProvider, input: { brief: string; materials: readonly Material[] }): Promise<Understanding> {
  const brief = input.brief.trim().slice(0, MAX_BRIEF_CHARS);
  const material = fitMaterial(input.materials);
  const user = understandUserMessage(brief, material);
  const sources = [brief, ...material.map((m) => m.text)];
  let failures: string[] = [];

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    let raw: unknown;
    try {
      raw = await provider.generateJson({
        system: UNDERSTAND_SYSTEM_PROMPT,
        user: attempt === 0 ? user : `${user}\n\n${draftRetryMessage(failures)}`,
        schemaHint: understandSchemaHint,
        jsonSchema: { name: "understanding", schema: UNDERSTAND_JSON_SCHEMA },
      });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      failures = ["The answer was not valid JSON."];
      continue;
    }
    const parsed = answerSchema.safeParse(raw);
    if (!parsed.success) {
      failures = ["The answer did not match the JSON shape: summary, title, profile, key_terms and questions are all required."];
      continue;
    }
    const answer = parsed.data;
    return {
      summary: answer.summary,
      title: checkTitle(answer.title, sources),
      // The profile goes through the same fill-in as a hand-chosen one, so it's always complete.
      profile: resolveProfile(answer.profile, null),
      key_terms: keepFoundTerms(answer.key_terms, sources),
      questions: cleanQuestions(answer.questions),
    };
  }
  throw new ApiError(502, "LLM_BAD_OUTPUT", "The AI returned an answer Ennam couldn't read. Try again.");
}
