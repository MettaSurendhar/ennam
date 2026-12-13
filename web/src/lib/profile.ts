// The talk profile (docs/AI.md §3): types and the presets shown on Prepare.
// Keep in step with server/src/llm/profile.ts, which fills in and checks what the browser sends.
export type TalkType = "seminar" | "project_review" | "interview_about_me" | "team_update" | "client_talk" | "other";
export type Level = "beginner" | "intermediate" | "expert";
export type Jargon = "plain" | "technical" | "business";
export type HookStyle = "question" | "story" | "fact" | "auto";

export type TalkProfile = {
  talk_type: TalkType;
  audience: string;
  speaker_role: string;
  field: string;
  level: Level;
  jargon: Jargon;
  target_seconds: number;
  hook_style: HookStyle;
  /** The speaker's own talk type when no preset fits, e.g. "viva answer". */
  purpose?: string;
  /** How the speaker wants it to sound, e.g. "friendly, no jargon". */
  style_note?: string;
};

type Preset = { type: Exclude<TalkType, "other">; label: string; audience: string; jargon: Jargon; level: Level; target: number; hook: HookStyle };

/** The five presets of AI.md §3, in the order shown. "Other" is what you get with none chosen. */
export const PRESETS: readonly Preset[] = [
  { type: "seminar", label: "Seminar", audience: "classmates", jargon: "plain", level: "beginner", target: 120, hook: "question" },
  { type: "project_review", label: "Project review", audience: "professors", jargon: "technical", level: "intermediate", target: 90, hook: "auto" },
  { type: "interview_about_me", label: "Interview: about me", audience: "hiring panel", jargon: "plain", level: "intermediate", target: 60, hook: "auto" },
  { type: "team_update", label: "Team update", audience: "my team", jargon: "technical", level: "intermediate", target: 120, hook: "fact" },
  { type: "client_talk", label: "Client or leadership talk", audience: "leadership", jargon: "business", level: "intermediate", target: 120, hook: "fact" },
];

export const STYLES: readonly { value: Jargon; label: string }[] = [
  { value: "technical", label: "Technical" },
  { value: "business", label: "Business" },
  { value: "plain", label: "Plain" },
];

export const LENGTHS = [60, 90, 120, 180, 300] as const;
export const MIN_SECONDS = 60;
export const MAX_SECONDS = 300;

/** Any length from 1 to 5 minutes, to the nearest 15 seconds. */
export function secondsFromMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 120;
  return Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round((minutes * 60) / 15) * 15));
}

/** "Something else": the speaker names the talk type in their own words. */
export const chooseOwnType = (profile: TalkProfile, purpose: string): TalkProfile => ({ ...profile, talk_type: "other", purpose });
/** Must-say terms a speaker can keep: as many as a talk holds (server/src/llm/schema.ts). Ennam suggests up to 8. */
export const MAX_TERMS = 12;

export const DEFAULT_PROFILE: TalkProfile = {
  talk_type: "other", audience: "", speaker_role: "", field: "",
  level: "intermediate", jargon: "plain", target_seconds: 120, hook_style: "auto",
};

/** Choosing a preset sets its style, level, opening and length, and fills the audience if it's empty or still a preset's. */
export function applyPreset(profile: TalkProfile, type: Preset["type"]): TalkProfile {
  const preset = PRESETS.find((p) => p.type === type);
  if (!preset) return profile;
  const presetAudience = PRESETS.some((p) => p.audience === profile.audience);
  const { purpose: _ownType, ...rest } = profile;
  return {
    ...rest,
    talk_type: preset.type,
    audience: !profile.audience.trim() || presetAudience ? preset.audience : profile.audience,
    jargon: preset.jargon,
    level: preset.level,
    hook_style: preset.hook,
    target_seconds: preset.target,
  };
}

/** Adds a must-say term: trimmed, at most 60 characters, no duplicates (any case), at most 8. */
export function addTerm(terms: readonly string[], raw: string): string[] {
  const term = raw.replace(/\s+/g, " ").trim().slice(0, 60);
  if (!term || terms.length >= MAX_TERMS || terms.some((t) => t.toLowerCase() === term.toLowerCase())) return [...terms];
  return [...terms, term];
}
