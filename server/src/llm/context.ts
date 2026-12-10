import {
  budgetFor, cleanText, HOOK_LABELS, HOOK_RULES, JARGON_LABELS, JARGON_RULES, LEVEL_LABELS, LEVEL_RULES, PRESETS,
  type Budget, type TalkProfile,
} from "./profile.js";
import { draftSchemaHint, draftSystemPrompt } from "./prompts/draft.js";

// The context builder (docs/AI.md §5): a pure function. Instructions go in the system prompt, rendered
// only from trusted values; everything the user typed or said goes in the user message, as JSON.

export type Answer = { question: string; answer: string };
export type Material = { name: string; text: string };

export type DraftInput = {
  brief: string;
  profile: TalkProfile;
  keyTerms: string[];
  answers: Answer[];
  materials: Material[];
  slideCount: number;
};

export type DraftContext = { system: string; user: string; schemaHint: string; budget: Budget };

export const MAX_BRIEF_CHARS = 30000;
export const MAX_KEY_TERMS = 8;
export const MAX_ANSWERS = 3;
export const MATERIAL_WORD_BUDGET = 6000;

const cleanBlock = (value: string, max: number): string =>
  value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ").trim().slice(0, max);

/** Must-say terms: cleaned, capped, without duplicates. */
export function cleanTerms(terms: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const term of terms) {
    const value = cleanText(term, 60);
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out.slice(0, MAX_KEY_TERMS);
}

/**
 * Material within the word budget, shared across files by size, keeping each file's opening words.
 * Control characters stripped, whitespace collapsed, and `truncated: true` on any file that was cut.
 */
export function fitMaterial(materials: readonly Material[], budget = MATERIAL_WORD_BUDGET): { name: string; text: string; truncated: boolean }[] {
  const files = materials.map((m) => ({ name: cleanText(m.name, 120), words: cleanText(m.text, Number.MAX_SAFE_INTEGER).split(" ").filter(Boolean) }));
  const total = files.reduce((sum, f) => sum + f.words.length, 0);
  return files.map((f) => {
    const share = total <= budget ? f.words.length : Math.floor((f.words.length / total) * budget);
    return { name: f.name, text: f.words.slice(0, share).join(" "), truncated: share < f.words.length };
  });
}

export function buildDraftContext(input: DraftInput): DraftContext {
  const { profile } = input;
  const structure = PRESETS[profile.talk_type].structure;
  const budget = budgetFor(profile.target_seconds, structure);
  const mustSay = cleanTerms(input.keyTerms);

  const system = draftSystemPrompt({
    talkTypeLabel: PRESETS[profile.talk_type].label,
    level: LEVEL_LABELS[profile.level],
    jargon: JARGON_LABELS[profile.jargon],
    targetSeconds: profile.target_seconds,
    targetWords: budget.targetWords,
    minWords: budget.minWords,
    maxWords: budget.maxWords,
    hookStyleLabel: HOOK_LABELS[profile.hook_style],
    jargonRule: JARGON_RULES[profile.jargon],
    levelRule: LEVEL_RULES[profile.level],
    hookRule: HOOK_RULES[profile.hook_style],
    parts: budget.parts,
    structure: structure.join(" → "),
    hasMustSay: mustSay.length > 0,
    maxPartWords: budget.maxPartWords,
    maxSentences: budget.maxSentences,
    partWords: budget.partWords,
    partSentences: budget.partSentences,
  });

  const user = JSON.stringify({
    profile: { audience: profile.audience, speaker_role: profile.speaker_role, field: profile.field },
    must_say: mustSay,
    brief: cleanBlock(input.brief, MAX_BRIEF_CHARS),
    answers: input.answers.slice(0, MAX_ANSWERS).map((a) => ({ question: cleanText(a.question, 300), answer: cleanText(a.answer, 1000) })),
    material: fitMaterial(input.materials),
    target_seconds: profile.target_seconds,
    slide_count: input.slideCount,
  });

  return { system, user, schemaHint: draftSchemaHint(profile.target_seconds), budget };
}

/** The texts a talk's facts may come from: brief, answers, material and the user's own must-say terms. */
export function sourcesOf(input: DraftInput): string[] {
  return [input.brief, ...input.answers.map((a) => a.answer), ...input.materials.map((m) => m.text), ...input.keyTerms];
}
