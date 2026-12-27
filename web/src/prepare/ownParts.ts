import type { OwnPart } from "../api/client";
import { scriptNote, type ScriptNote } from "./scriptText";

// "Your talk": the parts as the speaker builds them. The first part is the opening and the last the closing;
// the parts between can be added, moved and taken out. A part keeps its own name once the speaker types one;
// until then it's named by where it is, as the server names it (server/src/lib/ownScript.ts).

export const MAX_PARTS = 10;
export const MIN_PARTS = 3;

export type DraftPart = { key: number; title: string | null; text: string };

let nextKey = 1;
const part = (text = "", title: string | null = null): DraftPart => ({ key: nextKey++, title, text });

export const startParts = (): DraftPart[] => [part(), part(), part()];

export const autoName = (i: number, total: number): string => (i === 0 ? "Opening" : i === total - 1 ? "Closing" : `Part ${i}`);
export const nameOf = (parts: readonly DraftPart[], i: number): string => parts[i]?.title ?? autoName(i, parts.length);

/** A middle part: one that can be moved or taken out. */
export const isMiddle = (parts: readonly DraftPart[], i: number): boolean => i > 0 && i < parts.length - 1;

/** A new empty part, just before the closing. */
export function addPart(parts: readonly DraftPart[]): DraftPart[] {
  if (parts.length >= MAX_PARTS) return [...parts];
  return [...parts.slice(0, -1), part(), ...parts.slice(-1)];
}

export function removePart(parts: readonly DraftPart[], i: number): DraftPart[] {
  if (!isMiddle(parts, i) || parts.length <= MIN_PARTS) return [...parts];
  return parts.filter((_, k) => k !== i);
}

/** Moves a middle part up or down among the middle parts. */
export function movePart(parts: readonly DraftPart[], i: number, by: -1 | 1): DraftPart[] {
  const to = i + by;
  if (!isMiddle(parts, i) || !isMiddle(parts, to)) return [...parts];
  const out = [...parts];
  [out[i], out[to]] = [out[to]!, out[i]!];
  return out;
}

export const setText = (parts: readonly DraftPart[], i: number, text: string): DraftPart[] =>
  parts.map((p, k) => (k === i ? { ...p, text } : p));

/** An empty name goes back to the name by position. */
export const setName = (parts: readonly DraftPart[], i: number, title: string): DraftPart[] =>
  parts.map((p, k) => (k === i ? { ...p, title } : p));
export const settleName = (parts: readonly DraftPart[], i: number): DraftPart[] =>
  parts.map((p, k) => (k === i && !p.title?.trim() ? { ...p, title: null } : p));

/** Parts from a pasted script, named by position unless the server's name is a different one. */
export const fromSplit = (split: readonly OwnPart[]): DraftPart[] =>
  split.map((p, i) => part(p.text, p.title === autoName(i, split.length) ? null : p.title));

export const toSend = (parts: readonly DraftPart[]): OwnPart[] =>
  parts.map((p, i) => ({ title: nameOf(parts, i).trim(), text: p.text.trim() }));

const filled = (p: DraftPart | undefined): boolean => Boolean(p?.text.trim());

/** How long the talk is, and what's still missing before it can be rehearsed or heard. */
export function talkNote(parts: readonly DraftPart[]): ScriptNote {
  const note = scriptNote(parts.map((p) => p.text).join(" "));
  if (note.words === 0) return { ...note, text: `Write or say each part. ${note.text}` };
  if (!filled(parts[0]) || !filled(parts[parts.length - 1]) || !parts.some((p, i) => isMiddle(parts, i) && filled(p))) {
    return { ...note, ok: false, text: `${note.words} words. Add words to the opening, a part and the closing.` };
  }
  return note;
}
