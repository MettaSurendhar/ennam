// Small, pure helpers about a talk (flow schema v2, docs/AI.md §4), shared by every screen.
import type { Flow, Segment } from "../api/types";
import { findSeq, normWord, PLAN_WPM } from "../rehearse/normalize";
import { parseMarks, textTokens } from "../rehearse/script";
import type { SegmentInput } from "../rehearse/types";

export type Step = "prepare" | "draft" | "flow" | "rehearse" | "report" | "slides";
export const STEPS: { id: Exclude<Step, "slides">; label: string }[] = [
  { id: "prepare", label: "Prepare" },
  { id: "draft", label: "Draft" },
  { id: "flow", label: "Flow" },
  { id: "rehearse", label: "Rehearse" },
  { id: "report", label: "Report" },
];

export const fmt = (seconds: number): string => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const pad2 = (n: number): string => String(n).padStart(2, "0");

export const plainText = (text: string): string =>
  parseMarks(text).flatMap((t) => ("word" in t ? [t.word] : [])).join(" ");

const wordCount = (text: string): number => parseMarks(text).filter((t) => "word" in t).length;
export const estSecs = (text: string): number => Math.max(1, Math.round((wordCount(text) / PLAN_WPM) * 60));
export const talkSecs = (flow: Flow): number => flow.segments.reduce((sum, s) => sum + estSecs(s.text), 0);

const ROLE_BY_KIND: Record<Segment["kind"], string | null> = { opening: "hook", closing: "close", point: null };
/** The part's job as the mock labels it: "Hook", "Problem", … Older talks fall back to their kind. */
export function roleLabel(segment: Segment): string | null {
  const role = segment.role ?? ROLE_BY_KIND[segment.kind];
  return role ? role.charAt(0).toUpperCase() + role.slice(1) : null;
}

export const keyTermsOf = (flow: Flow): string[] =>
  flow.key_terms ?? [...new Set(flow.segments.flatMap((s) => s.key_terms ?? []))];

export const segmentsOf = (flow: Flow): SegmentInput[] =>
  flow.segments.map((s) => ({ id: s.id, title: s.title, role: roleLabel(s), text: s.text }));

/** A must-say term is in the talk when its normalised words appear in order. */
export function hasTerm(flow: Flow, term: string): boolean {
  const words = flow.segments.flatMap((s) => plainText(s.text).split(/\s+/)).map(normWord).filter(Boolean);
  return findSeq(words, textTokens(term)) >= 0;
}

export type LengthFit = { secs: number; target: number | null; fits: boolean; off: number };
export function lengthFit(flow: Flow): LengthFit {
  const secs = talkSecs(flow);
  const target = flow.target_seconds;
  const off = target ? (secs - target) / target : 0;
  return { secs, target, fits: Math.abs(off) <= 0.15, off };
}

export function formatMinutes(seconds: number | null): string {
  if (!seconds) return "";
  const minutes = seconds / 60;
  return `${Number.isInteger(minutes) ? minutes : minutes.toFixed(1)} min`;
}
