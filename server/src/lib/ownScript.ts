import { flowSchema, type Flow } from "../llm/schema.js";
import { WORDS_PER_MINUTE } from "../llm/profile.js";
import { markUnmarked } from "./autoMarks.js";

// "Paste my script": the speaker's own words become a talk to rehearse, in code, with no AI. The words are
// never changed; the script is only split into parts and marked for delivery.

export const MIN_SCRIPT_WORDS = 20;
/** About 5 minutes, the longest talk Ennam works with. */
export const MAX_SCRIPT_WORDS = 700;
const MAX_PARTS = 10;
const MAX_PART_WORDS = 140;
const WORDS_PER_PART = 90;
/** A sentence with no full stop for this long is cut, so no part gets too long to practise. */
const MAX_SENTENCE_WORDS = 35;

export type ScriptResult = { ok: true; flow: Flow } | { ok: false; message: string };

const wordsOf = (text: string): string[] => text.split(/\s+/).filter(Boolean);
const count = (text: string): number => wordsOf(text).length;

/** Takes out what Ennam would read as marks (`*`, `~`, `/`), bullets and headings' signs. The words stay. */
export function cleanScript(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u200b\ufeff]/g, " ")
    .replace(/^[ \t]*(?:[-•–]|#{1,6}|\d+[.)])[ \t]+/gm, "")
    .replace(/[*~]/g, "")
    .replace(/\/+/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

const SHORT_FORM = /(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e)\.$/i;

function sentencesOf(text: string): string[] {
  const out: string[] = [];
  for (const piece of text.split(/(?<=[.?!…])\s+/)) {
    const before = out.at(-1);
    if (before !== undefined && SHORT_FORM.test(before)) out[out.length - 1] = `${before} ${piece}`;
    else out.push(piece);
  }
  return out.flatMap((sentence) => {
    const words = wordsOf(sentence);
    const pieces = Math.ceil(words.length / MAX_SENTENCE_WORDS);
    return Array.from({ length: pieces }, (_, i) => words.slice(Math.round((i * words.length) / pieces), Math.round(((i + 1) * words.length) / pieces)).join(" "));
  });
}

/** Splits pieces, in order, into `parts` groups of about the same number of words, none empty. */
function even(pieces: readonly string[], parts: number): string[] {
  const total = pieces.reduce((n, p) => n + count(p), 0);
  const groups: string[][] = Array.from({ length: parts }, () => []);
  let at = 0;
  let words = 0;
  pieces.forEach((piece, i) => {
    const left = pieces.length - i;
    const groupsAfter = parts - 1 - at;
    const full = words + count(piece) / 2 > (total * (at + 1)) / parts;
    if (at < parts - 1 && groups[at]!.length > 0 && (full || left <= groupsAfter)) at += 1;
    groups[at]!.push(piece);
    words += count(piece);
  });
  return groups.map((g) => g.join(" "));
}

/** The speaker's own paragraphs when they make 3 to 10 parts of a size to practise; otherwise even parts by sentence. */
export function splitScript(text: string): string[] {
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (paragraphs.length >= 3 && paragraphs.length <= MAX_PARTS && paragraphs.every((p) => count(p) <= MAX_PART_WORDS)) return paragraphs;
  const sentences = paragraphs.flatMap(sentencesOf);
  const parts = Math.min(MAX_PARTS, Math.max(3, Math.round(count(text) / WORDS_PER_PART)));
  if (sentences.length >= parts) return even(sentences, parts);
  return even(wordsOf(text), parts);
}

const CUES = { opening: "Look up, and start calm.", point: "Steady and clear.", closing: "Slow down, and land it." } as const;

/** Why Ennam can't take this text as a talk, or null when it can. */
function scriptProblem(text: string): string | null {
  const words = count(text);
  if (words < MIN_SCRIPT_WORDS) return `Add a little more: a talk needs at least ${MIN_SCRIPT_WORDS} words.`;
  if (words > MAX_SCRIPT_WORDS) return `That's ${words} words. Ennam works with up to ${MAX_SCRIPT_WORDS}, about 5 minutes of talking.`;
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  if (latin < letters * 0.8) return "Ennam listens for English when you rehearse. Use the English version, or tell Ennam about your talk and it will write one.";
  return null;
}

export type OwnPart = { title: string; text: string };

const kindAt = (i: number, total: number): "opening" | "point" | "closing" => (i === 0 ? "opening" : i === total - 1 ? "closing" : "point");
/** A part's name when the speaker gives none: Opening, Part 1, Part 2…, Closing. */
export const defaultPartTitle = (i: number, total: number): string => {
  const kind = kindAt(i, total);
  return kind === "opening" ? "Opening" : kind === "closing" ? "Closing" : `Part ${i}`;
};

/** A pasted script split into parts to edit: the words as written, no marks yet. */
export function scriptToParts(raw: string): { ok: true; parts: OwnPart[] } | { ok: false; message: string } {
  const text = cleanScript(raw);
  const problem = scriptProblem(text);
  if (problem) return { ok: false, message: problem };
  const parts = splitScript(text);
  return { ok: true, parts: parts.map((part, i) => ({ title: defaultPartTitle(i, parts.length), text: part })) };
}

function partsFlow(parts: readonly OwnPart[], title: string, words: number): Flow {
  const flow = flowSchema.parse({
    title,
    language: "en",
    target_seconds: Math.round((words / WORDS_PER_MINUTE) * 60),
    segments: parts.map((part, i) => {
      const kind = kindAt(i, parts.length);
      return {
        id: `s${i + 1}`, kind, title: part.title.trim().slice(0, 80) || defaultPartTitle(i, parts.length),
        text: part.text, slide_hint: null, delivery: { pace: "normal", cue: CUES[kind] },
      };
    }),
    questions: [],
    flags: [],
  });
  return markUnmarked(flow).flow;
}

export function scriptToFlow(raw: string, title: string): ScriptResult {
  const split = scriptToParts(raw);
  if (!split.ok) return split;
  return { ok: true, flow: partsFlow(split.parts, title, count(cleanScript(raw))) };
}

/**
 * "Your talk": the parts as the speaker named and wrote them. Empty parts are left out; the first is the
 * opening and the last the closing. Only the marks are added.
 */
export function ownPartsToFlow(raw: readonly OwnPart[], title: string): ScriptResult {
  const parts = raw
    .map((p) => ({ title: p.title.replace(/\s+/g, " ").trim(), text: cleanScript(p.text).replace(/\s+/g, " ").trim() }))
    .filter((p) => p.text.length > 0);
  if (parts.length < 3) return { ok: false, message: "A talk needs an opening, at least one part and a closing, each with some words." };
  if (parts.length > MAX_PARTS) return { ok: false, message: `Ennam works with up to ${MAX_PARTS} parts. Join some of them.` };
  const all = parts.map((p) => p.text).join(" ");
  const problem = scriptProblem(all);
  if (problem) return { ok: false, message: problem };
  return { ok: true, flow: partsFlow(parts, title, count(all)) };
}
