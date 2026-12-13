import type { Flow } from "../llm/schema.js";
import { stripMarkup } from "./markup.js";

// Marks for a part that has none (a hand edit): added in code when the speaker opens the Flow, so every part can
// be practised with pauses and stress. Words are never changed: stripping the marks gives back the same text.

const MAX_STRESS = 3;
/** A sentence this long gets one short pause at a comma, after at least this many words. */
const LONG_SENTENCE = 14;
const MIN_CLAUSE = 6;
/** A sentence this short is a punch line ("Yes.", "It's Ennam."): a full pause after it. */
const PUNCH_WORDS = 4;
/** The closing words are slowed down to land the point, when the last sentence has at least this many words. */
const SLOW_WORDS = 2;
const SLOW_MIN_SENTENCE = 3;

const STRESS_OR_SLOW = /\*[^*~]+\*|~[^*~]+~/;
const PAUSE = /(^|\s)\/\/?(\s|$)/;

export const hasMarks = (text: string): boolean => STRESS_OR_SLOW.test(text) || PAUSE.test(text);

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The first time each term appears (whole words, any case) becomes *stress*, at most three, longest terms first. */
function stress(text: string, terms: readonly string[]): string {
  let out = text;
  let count = 0;
  for (const term of [...new Set(terms.map((t) => t.trim()).filter(Boolean))].sort((a, b) => b.length - a.length)) {
    if (count >= MAX_STRESS) break;
    const at = new RegExp(`(^|[^\\p{L}\\p{N}*])(${escape(term)})(?=$|[^\\p{L}\\p{N}*])`, "iu").exec(out);
    if (!at || /[*~]/.test(at[2]!)) continue;
    const start = at.index + at[1]!.length;
    // Not inside a stress already made.
    if ((out.slice(0, start).match(/\*/g)?.length ?? 0) % 2 === 1) continue;
    out = `${out.slice(0, start)}*${at[2]}*${out.slice(start + at[2]!.length)}`;
    count += 1;
  }
  if (count === 0) {
    // No term in this part: stress its first number with its unit ("60 students", "2 minutes", "40%").
    out = out.replace(/(^|\s)(?!\*)(\d[\d,.]*(?:%|\s[a-z]+)?)(?=[\s.,!?;:]|$)/i, (_m, lead: string, num: string) => `${lead}*${num.replace(/[.,]$/, "")}*${num.match(/[.,]$/)?.[0] ?? ""}`);
  }
  return out;
}

const oddStars = (text: string): boolean => (text.match(/\*/g)?.length ?? 0) % 2 === 1;
const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length;

/** One short pause at a comma in a long sentence, once the clause before it has a few words, never mid-list. */
function commaPause(sentence: string): string {
  if (wordCount(sentence) < LONG_SENTENCE) return sentence;
  const parts = sentence.split(/(?<=,)\s+/);
  let out = parts[0]!;
  let done = false;
  for (const next of parts.slice(1)) {
    // Not inside a list of names ("Tamil, Tanglish, Hindi"): the next clause starts with a small letter.
    const ready: boolean = !done && !oddStars(out) && wordCount(out) >= MIN_CLAUSE && wordCount(next) >= 3 && /^[a-z]/.test(next);
    out += ready ? ` / ${next}` : ` ${next}`;
    done ||= ready;
  }
  return out;
}

/** The last sentence's closing words are said slowly (~wider~), to land the point; never inside a stress. */
function slowEnding(sentence: string): string {
  const words = sentence.split(" ");
  if (words.length < SLOW_MIN_SENTENCE) return sentence;
  const head = words.slice(0, -SLOW_WORDS).join(" ");
  const tail = words.slice(-SLOW_WORDS).join(" ");
  const m = /^(.*?)([.?!…,;:]*)$/.exec(tail)!;
  if (!m[1] || /[*~]/.test(m[1]) || oddStars(head)) return sentence;
  return `${head} ~${m[1]}~${m[2]}`;
}

/**
 * One part's text with marks, as Ennam's own talks have them: stress on its terms and first number; a new line (short
 * pause) between sentences and at a comma in a long one; a dot (full pause) after a question or a punch line, and at
 * the end of the opening; the closing words slowed down.
 */
export function markPart(text: string, terms: readonly string[], opts: { endPause?: boolean } = {}): string {
  const plain = text.replace(/\s+/g, " ").trim();
  if (!plain || hasMarks(plain)) return text;
  const sentences = stress(plain, terms).split(/(?<=[.?!…])\s+(?=\S)/).map(commaPause);
  const last = sentences.length - 1;
  sentences[last] = slowEnding(sentences[last]!);
  let marked = sentences.reduce((acc, s, i) => {
    if (i === 0) return s;
    if (oddStars(acc)) return `${acc} ${s}`;
    const before = stripMarkup(sentences[i - 1]!);
    const full = /\?$/.test(before) || wordCount(before) <= PUNCH_WORDS;
    return `${acc} ${full ? "//" : "/"} ${s}`;
  }, "");
  if (opts.endPause) marked += " //";
  return stripMarkup(marked) === stripMarkup(plain) ? marked : text;
}

/** Every part without marks gets them; the others stay as they are. `marked` lists the parts changed (1-based). */
export function markUnmarked(flow: Flow): { flow: Flow; marked: number[] } {
  const marked: number[] = [];
  const segments = flow.segments.map((s, i) => {
    if (hasMarks(s.text)) return s;
    const text = markPart(s.text, [...(s.key_terms ?? []), ...(flow.key_terms ?? [])], { endPause: s.kind === "opening" });
    if (text === s.text) return s;
    marked.push(i + 1);
    return { ...s, text };
  });
  return { flow: { ...flow, segments }, marked };
}
