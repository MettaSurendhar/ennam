import type { Flow } from "../llm/schema.js";
import { stripMarkup, validateMarkup } from "./markup.js";

// The speaker's own changes (K6): a hand edit of one part, and "Looks good" on a flag. Pure; the routes save
// each result as a new version made by the user, so Undo works the same as after a fix.

export const MAX_EDIT_WORDS = 150;

export type EditResult = { ok: true; flow: Flow } | { ok: false; message: string };

const squash = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Whether a flag's quoted words are still in a part's text (marks ignored). */
export const quoteStillIn = (text: string, quote: string): boolean => squash(stripMarkup(text)).includes(squash(quote));

/**
 * Replaces one part's text with the speaker's words (1–150 words, marks that parse) and tags it edited by
 * the user. A flag on that part stays only if the words it quotes are still there.
 */
export function editPart(flow: Flow, segmentId: string, text: string): EditResult {
  const markup = validateMarkup(text);
  if (!markup.ok) return { ok: false, message: `The marks don't fit: ${markup.error}` };
  const words = markup.plainText.split(/\s+/).filter(Boolean).length;
  if (words < 1 || words > MAX_EDIT_WORDS) return { ok: false, message: `A part can have 1 to ${MAX_EDIT_WORDS} words; this has ${words}.` };
  if (!flow.segments.some((s) => s.id === segmentId)) return { ok: false, message: "That part isn't in the talk." };

  const plain = squash(markup.plainText);
  return {
    ok: true,
    flow: {
      ...flow,
      segments: flow.segments.map((s) => (s.id === segmentId ? { ...s, text: text.trim(), edited_by_user: true } : s)),
      flags: flow.flags.filter((f) => f.segment_id !== segmentId || (f.quote !== undefined && plain.includes(squash(f.quote)))),
    },
  };
}

/** "Looks good": the speaker checked the flag, so it goes. */
export function dismissFlag(flow: Flow, segmentId: string, note: string): EditResult {
  const index = flow.flags.findIndex((f) => f.segment_id === segmentId && f.note === note);
  if (index < 0) return { ok: false, message: "That flag isn't in the talk." };
  return { ok: true, flow: { ...flow, flags: flow.flags.filter((_, i) => i !== index) } };
}
