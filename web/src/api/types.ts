import type { RehearsalMetricsV2 } from "../rehearse/types";
import type { TalkProfile } from "../lib/profile";

export type Session = {
  id: string;
  client_id: string | null;
  title: string;
  mode: "presentation" | "post";
  target_seconds: number | null;
  is_demo: number;
  created_at: string;
  updated_at: string;
};

export type Message = {
  id: string;
  session_id: string;
  role: "user" | "assistant" | "system";
  kind: "transcript" | "instruction" | "flow" | "rehearsal" | "error" | "note";
  content: string;
  meta_json: string | null;
  created_at: string;
};

// Flow schema v2 (docs/AI.md §4): every new field is optional, so older talks stay valid.
export type Role = "hook" | "story" | "problem" | "solution" | "how" | "proof" | "impact" | "point" | "next" | "ask" | "close";

export type Segment = {
  id: string;
  kind: "opening" | "point" | "closing";
  role?: Role;
  title: string;
  text: string;
  key_terms?: string[];
  edited_by_user?: boolean;
  slide_hint: number | null;
  delivery: { pace: "slow" | "normal" | "fast"; cue: string };
};

export type Flow = {
  title: string;
  language: "en";
  target_seconds: number | null;
  segments: Segment[];
  key_terms?: string[];
  questions: string[];
  flags: { segment_id: string; note: string; quote?: string }[];
};

export type FlowVersion = {
  id: string;
  session_id: string;
  version: number;
  flow_json: string;
  created_by: "llm" | "user" | "demo" | "restore";
  message_id: string | null;
  created_at: string;
};

export type Asset = {
  id: string;
  session_id: string;
  kind: "image" | "pdf_page" | "pptx_image";
  filename: string;
  stored_name: string;
  mime: string;
  width: number | null;
  height: number | null;
  position: number;
  label: string | null;
  created_at: string;
};

/** A file the speaker gave Ennam to read (K1): only its text is kept, on the server. */
export type MaterialKind = "pdf" | "pptx" | "docx" | "md" | "txt" | "image";
export type Material = { id: string; name: string; kind: MaterialKind; words: number };

/** What the server's code checks found in a new draft (docs/AI.md §7.7). */
export type DraftChecks = { words: number; target_words: number; missing_terms: string[]; unverified_numbers: string[]; unverified_names: string[] };

export type SessionDetail = {
  session: Session;
  messages: Message[];
  latest_flow: (FlowVersion & { flow: Flow }) | null;
  assets: Asset[];
  segment_assets: { session_id: string; segment_id: string; asset_id: string }[];
  /** Newest first, with each run's numbers and script text (REHEARSAL.md §9). */
  last_rehearsals: { id: string; created_at: string; metrics: RehearsalMetricsV2 | null; has_report?: boolean }[];
  profile?: TalkProfile | null;
  materials?: Material[];
  /** What Ennam understood from the brief and files (K2); `current` is false once either has changed. */
  understanding?: Understanding | null;
};

export type Question = { id: string; text: string; why: string };

export type Understanding = {
  summary: string;
  /** Ennam's title for the talk; null when it didn't pass the code checks. */
  title: string | null;
  key_terms: string[];
  questions: Question[];
  answers: Record<string, string>;
  skipped: string[];
  current: boolean;
  /** What changed since Ennam read: the brief, or the files (added, removed or changed). */
  changed?: "brief" | "files" | null;
};

/** What POST /understand returns (docs/AI.md §7.7). */
export type UnderstandResult = {
  summary: string;
  title: string | null;
  title_applied: boolean;
  profile: TalkProfile;
  key_terms: string[];
  questions: Question[];
};

/** The free beta's daily limits (server/src/lib/dailyLimits.ts); null where there's none. */
export type DailyUse = Record<"drafts" | "changes", { limit: number; left: number } | null>;

/** How much Ennam has been used (server/src/db/repo/visits.ts): counts and times, nothing personal. */
export type UsageTotals = { people: number; rehearsals: number; practised_secs: number };
export type Visit = {
  user: number; started_at: string; last_at: string; active_secs: number; timezone: string | null; device: string | null;
  drafts: number; changes: number; scripts: number; rehearsals: number; practised_secs: number;
};
export type UsageLog = {
  summary: UsageTotals & { since: string | null; visitors: number; came_back: number; visits: number; drafts: number; changes: number; scripts: number; active_secs: number };
  visits: Visit[];
  this_browser_counts: boolean;
  home_shows_from: number;
};
