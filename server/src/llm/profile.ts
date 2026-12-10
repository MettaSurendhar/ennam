import { z } from "zod";

// The talk profile (docs/AI.md §3): one prompt, many audiences. Personas are presets of this, not separate prompts.
export const TALK_TYPES = ["seminar", "project_review", "interview_about_me", "team_update", "client_talk", "other"] as const;
export const LEVELS = ["beginner", "intermediate", "expert"] as const;
export const JARGONS = ["plain", "technical", "business"] as const;
export const HOOK_STYLES = ["question", "story", "fact", "auto"] as const;
export const ROLES = ["hook", "story", "problem", "solution", "how", "proof", "impact", "point", "next", "ask", "close"] as const;

export type TalkType = typeof TALK_TYPES[number];
export type Level = typeof LEVELS[number];
export type Jargon = typeof JARGONS[number];
export type HookStyle = typeof HOOK_STYLES[number];
export type Role = typeof ROLES[number];

export const MIN_SECONDS = 60;
export const MAX_SECONDS = 300;
export const WORDS_PER_MINUTE = 130;

/** Strips control characters and collapses whitespace in text the user controls. */
export function cleanText(value: string, max: number): string {
  return value.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export const clampSeconds = (seconds: number): number =>
  Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(seconds)));

export const talkProfileSchema = z.object({
  talk_type: z.enum(TALK_TYPES),
  audience: z.string().transform((v) => cleanText(v, 60)).pipe(z.string().min(1)),
  speaker_role: z.string().transform((v) => cleanText(v, 80)),
  field: z.string().transform((v) => cleanText(v, 60)),
  level: z.enum(LEVELS),
  jargon: z.enum(JARGONS),
  target_seconds: z.number().int().transform(clampSeconds),
  hook_style: z.enum(HOOK_STYLES),
  // The speaker's own words when the presets don't fit (K3 chips): data in the user message, never the system prompt.
  purpose: z.string().transform((v) => cleanText(v, 80)).optional(),
  style_note: z.string().transform((v) => cleanText(v, 120)).optional(),
});

export type TalkProfile = z.infer<typeof talkProfileSchema>;

/** What the API accepts: any subset of the profile. Missing values come from the preset, then the defaults. */
export const profileInputSchema = z.object({
  talk_type: z.enum(TALK_TYPES).optional(),
  audience: z.string().max(200).optional(),
  speaker_role: z.string().max(200).optional(),
  field: z.string().max(200).optional(),
  level: z.enum(LEVELS).optional(),
  jargon: z.enum(JARGONS).optional(),
  target_seconds: z.number().int().min(1).max(3600).optional(),
  hook_style: z.enum(HOOK_STYLES).optional(),
  purpose: z.string().max(200).optional(),
  style_note: z.string().max(300).optional(),
});

export type ProfileInput = z.infer<typeof profileInputSchema>;

type Preset = { label: string; jargon: Jargon; level: Level; target: number; hook: HookStyle; structure: Role[] };

export const PRESETS: Record<TalkType, Preset> = {
  seminar: { label: "Seminar", jargon: "plain", level: "beginner", target: 120, hook: "question", structure: ["hook", "story", "point", "point", "impact", "close"] },
  project_review: { label: "Project review", jargon: "technical", level: "intermediate", target: 90, hook: "auto", structure: ["hook", "problem", "solution", "how", "proof", "close"] },
  interview_about_me: { label: "Interview: about me", jargon: "plain", level: "intermediate", target: 60, hook: "auto", structure: ["hook", "story", "proof", "point", "close"] },
  team_update: { label: "Team update", jargon: "technical", level: "intermediate", target: 120, hook: "fact", structure: ["hook", "point", "point", "problem", "ask", "close"] },
  client_talk: { label: "Client or leadership talk", jargon: "business", level: "intermediate", target: 120, hook: "fact", structure: ["hook", "problem", "solution", "impact", "ask", "close"] },
  other: { label: "Talk", jargon: "plain", level: "intermediate", target: 120, hook: "auto", structure: ["hook", "story", "point", "point", "close"] },
};

/**
 * Fills a profile from what the user chose. The preset of the chosen type supplies the rest;
 * with no type at all, the defaults of §3 apply (`other`, "your audience", plain, intermediate, auto).
 */
export function resolveProfile(input: ProfileInput | undefined, fallbackSeconds: number | null): TalkProfile {
  const type = input?.talk_type ?? "other";
  const preset = PRESETS[type];
  const chosenType = input?.talk_type !== undefined;
  return talkProfileSchema.parse({
    talk_type: type,
    audience: cleanText(input?.audience ?? "", 60) || "your audience",
    speaker_role: input?.speaker_role ?? "",
    field: input?.field ?? "",
    level: input?.level ?? (chosenType ? preset.level : "intermediate"),
    jargon: input?.jargon ?? (chosenType ? preset.jargon : "plain"),
    target_seconds: input?.target_seconds ?? fallbackSeconds ?? (chosenType ? preset.target : 120),
    hook_style: input?.hook_style ?? (chosenType ? preset.hook : "auto"),
    ...(cleanText(input?.purpose ?? "", 80) ? { purpose: input?.purpose } : {}),
    ...(cleanText(input?.style_note ?? "", 120) ? { style_note: input?.style_note } : {}),
  });
}

export const LEVEL_LABELS: Record<Level, string> = { beginner: "beginner", intermediate: "intermediate", expert: "expert" };
export const JARGON_LABELS: Record<Jargon, string> = { plain: "plain", technical: "technical", business: "business" };
export const HOOK_LABELS: Record<HookStyle, string> = {
  question: "a question",
  story: "a short moment from the brief",
  fact: "a striking fact",
  auto: "your choice of a question, a short moment or a fact",
};

export const JARGON_RULES: Record<Jargon, string> = {
  technical: "Use the field's terms precisely: name the tools, methods and numbers. Explain how it works. Define only rare terms, in a short clause.",
  business: "Lead with outcomes: time, money, risk and decisions. Turn technical detail into what it means for them. At most one technical term per part, explained in plain words.",
  plain: "No jargon. Everyday words and one concrete example. If a term is unavoidable, explain it in a few words the first time.",
};

export const LEVEL_RULES: Record<Level, string> = {
  beginner: "Define each key term the first time you use it, with a quick example.",
  intermediate: "Assume they know the basics of the field; spend the time on what is specific to this work.",
  expert: "Skip the basics. Go straight to decisions, trade-offs and results.",
};

export const HOOK_RULES: Record<HookStyle, string> = {
  question: "Open with one short question this audience cares about, then answer it in the next sentence.",
  story: "Open with a one- or two-sentence moment taken from the brief. Never invent a story.",
  fact: "Open with the most striking fact from the sources, stated plainly.",
  auto: "Choose the opening that fits the sources best: a question, a short moment from the brief, or the most striking fact.",
};

/**
 * What kind of speaking each talk type is (K3, after the manual test): its form, how it opens when the
 * type needs a particular opening, and how it ends. An interview answer is not a presentation.
 */
export const FORMS: Record<TalkType, { form: string; opening?: string; close: string }> = {
  seminar: {
    form: "This is a short teaching talk to a group: make one idea clear, step by step.",
    close: "The close says what to remember, then thanks the audience.",
  },
  project_review: {
    form: "This is a review in front of evaluators: the problem, what was built, how it works and the evidence, said plainly so they can question it.",
    close: "The close states the result and what comes next, then thanks the panel.",
  },
  interview_about_me: {
    form: "This is a spoken answer to an interviewer's question, not a presentation. Speak in the first person, as in a conversation: who you are now, what you did, what it shows, and why it fits this role. No question to the listener, no greeting, no \"thank you\".",
    opening: "Open with who you are now, in one plain sentence.",
    close: "End on why you fit this role, in one sentence.",
  },
  team_update: {
    form: "This is a status update to colleagues: what is done, what is blocked, and what you need. No storytelling.",
    close: "End with what you need from them and by when, if the sources say so.",
  },
  client_talk: {
    form: "This is a talk to decision makers: lead with what it means for them, then the evidence, then the decision you want.",
    close: "End with the decision or next step you are asking for, then thank them.",
  },
  other: {
    form: "This is a short talk to this audience.",
    close: "The close says what to remember or do, then thanks the audience.",
  },
};

export type Budget = {
  targetWords: number;
  minWords: number;
  maxWords: number;
  maxPartWords: 45 | 60 | 90;
  maxSentences: 3 | 4 | 6;
  parts: number;
  /** What each middle part should hold so the parts add up to the target (models can't count a whole talk). */
  partWords: number;
  partSentences: number;
};

const EDGE_WORDS = 20; // about what the hook and the close each hold
const WORDS_PER_SENTENCE = 14;

/** The length budget of docs/AI.md §4: the prompt and the validator both use these numbers. */
export function budgetFor(targetSeconds: number, structure: readonly Role[]): Budget {
  const seconds = clampSeconds(targetSeconds);
  const targetWords = Math.round((seconds * WORDS_PER_MINUTE) / 60);
  const [maxPartWords, maxSentences] = seconds <= 90 ? [45, 3] as const : seconds <= 180 ? [60, 4] as const : [90, 6] as const;
  const middleRoles = Math.max(1, structure.length - 2);
  const wanted = Math.ceil((targetWords - 40) / (0.8 * maxPartWords));
  const parts = 2 + Math.min(8, Math.max(middleRoles, wanted));
  const partWords = Math.min(maxPartWords, Math.max(12, Math.round((targetWords - 2 * EDGE_WORDS) / (parts - 2))));
  return {
    targetWords,
    // Rounded as in the §4 table: 90 s gives 166–224, 180 s gives 332–448.
    minWords: Math.round(targetWords * 0.85),
    maxWords: Math.floor(targetWords * 1.15),
    maxPartWords,
    maxSentences,
    parts,
    partWords,
    partSentences: Math.min(maxSentences, Math.ceil(partWords / WORDS_PER_SENTENCE)),
  };
}
