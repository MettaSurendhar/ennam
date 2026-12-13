import type { Flow } from "../llm/schema.js";
import { stripMarkup } from "./markup.js";

// Marks for a part that has none (a hand edit): added in code when the speaker opens the Flow, so every part can
// be practised with pauses and stress. Words are never changed: stripping the marks gives back the same text.

const MAX_STRESS = 3;
/** A sentence this long gets a short pause at a comma, after at least this many words. */
const LONG_SENTENCE = 12;
const MIN_CLAUSE = 5;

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
    out = out.replace(/(^|\s)(\d[\d,.]*(?:%|\s[a-z]+)?)(?=[\s.,!?;:]|$)/i, (_m, lead: string, num: string) => `${lead}*${num.replace(/[.,]$/, "")}*${num.match(/[.,]$/)?.[0] ?? ""}`);
  }
  return out;
}

/** A short pause after a comma in a long sentence, once the clause before it has a few words. */
function commaPauses(sentence: string): string {
  if (sentence.split(/\s+/).length <= LONG_SENTENCE) return sentence;
  const parts = sentence.split(/(?<=,)\s+/);
  let out = parts[0]!;
  let clause = out.split(/\s+/).length;
  let added = 0;
  for (const next of parts.slice(1)) {
    const insideStress = (out.match(/\*/g)?.length ?? 0) % 2 === 1;
    if (!insideStress && clause >= MIN_CLAUSE && added < 2) { out += ` / ${next}`; added += 1; clause = 0; }
    else out += ` ${next}`;
    clause += next.split(/\s+/).length;
  }
  return out;
}

/** One part's text with marks: stress on its terms, a short pause between sentences, a full pause after a question. */
export function markPart(text: string, terms: readonly string[]): string {
  const plain = text.replace(/\s+/g, " ").trim();
  if (!plain || hasMarks(plain)) return text;
  const sentences = stress(plain, terms).split(/(?<=[.?!…])\s+(?=\S)/);
  const marked = sentences.map(commaPauses).reduce((acc, s, i) => {
    if (i === 0) return s;
    const insideStress = (acc.match(/\*/g)?.length ?? 0) % 2 === 1;
    return insideStress ? `${acc} ${s}` : `${acc} ${/\?$/.test(sentences[i - 1]!) ? "//" : "/"} ${s}`;
  }, "");
  return stripMarkup(marked) === stripMarkup(plain) ? marked : text;
}

/** Every part without marks gets them; the others stay as they are. `marked` lists the parts changed (1-based). */
export function markUnmarked(flow: Flow): { flow: Flow; marked: number[] } {
  const marked: number[] = [];
  const segments = flow.segments.map((s, i) => {
    if (hasMarks(s.text)) return s;
    const text = markPart(s.text, [...(s.key_terms ?? []), ...(flow.key_terms ?? [])]);
    if (text === s.text) return s;
    marked.push(i + 1);
    return { ...s, text };
  });
  return { flow: { ...flow, segments }, marked };
}
