import { stripMarkup } from "../lib/markup.js";
import { findSeq, heardTokens } from "../lib/words.js";
import type { Budget } from "./profile.js";
import type { Flow, Segment } from "./schema.js";
import { sentencesOf } from "./validate.js";

// Code checks after a Draft call (docs/AI.md §7.2–7.4). Pure functions.

export type DraftChecks = { words: number; target_words: number; missing_terms: string[]; unverified_numbers: string[]; unverified_names: string[] };

const plainWords = (text: string): number => stripMarkup(text).split(/\s+/).filter(Boolean).length;

export const talkWords = (flow: Flow): number => flow.segments.reduce((sum, s) => sum + plainWords(s.text), 0);

/** §7.2: null when the talk is within the budget's ±15%, otherwise the retry line. */
export function lengthFailure(flow: Flow, budget: Budget): string | null {
  const words = talkWords(flow);
  if (words >= budget.minWords && words <= budget.maxWords) return null;
  return `Your talk has ${words} words. It must have about ${budget.targetWords} (between ${budget.minWords} and ${budget.maxWords}). Make each middle part about ${budget.partWords} words.`;
}

/** §7.3: a term is used when its normalised words appear in order in the talk's plain text. */
export function missingTerms(flow: Flow, terms: readonly string[]): string[] {
  const talk = heardTokens(flow.segments.map((s) => stripMarkup(s.text)).join(" "));
  return terms.filter((term) => {
    const seq = heardTokens(term);
    return seq.length > 0 && findSeq(talk, seq) < 0;
  });
}

// §7.4: Tanglish, Tamil, Hinglish and Hindi number words in the sources, spelling variants included.
// "do" and "saath" are left out: in Hinglish they mostly mean "do" (or "give") and "with", not 2 and 60.
const SOURCE_NUMBERS: Record<string, number> = {
  oru: 1, onnu: 1, ondru: 1, rendu: 2, irandu: 2, moonu: 3, moondru: 3, naalu: 4, naangu: 4,
  anju: 5, aindhu: 5, ainthu: 5, aaru: 6, ezhu: 7, yezhu: 7, ettu: 8, ombodhu: 9, onbadhu: 9, pathu: 10,
  iruvathu: 20, irubadhu: 20, muppathu: 30, muppadhu: 30, naarpathu: 40, narpadhu: 40, aimbathu: 50,
  aimbadhu: 50, arubathu: 60, arubadhu: 60, ezhubathu: 70, elupadhu: 70, enbathu: 80, embadhu: 80,
  thonnooru: 90, thonnuru: 90, nooru: 100, aayiram: 1000,
  "ஒன்று": 1, "ஒரு": 1, "இரண்டு": 2, "ரெண்டு": 2, "மூன்று": 3, "மூணு": 3, "நான்கு": 4, "நாலு": 4,
  "ஐந்து": 5, "அஞ்சு": 5, "ஆறு": 6, "ஏழு": 7, "எட்டு": 8, "ஒன்பது": 9, "பத்து": 10, "இருபது": 20,
  "முப்பது": 30, "நாற்பது": 40, "ஐம்பது": 50, "அறுபது": 60, "எழுபது": 70, "எண்பது": 80,
  "தொண்ணூறு": 90, "நூறு": 100, "ஆயிரம்": 1000,
  ek: 1, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chheh: 6, saat: 7, aath: 8, nau: 9, das: 10, dus: 10,
  bees: 20, tees: 30, chalis: 40, chaalis: 40, pachas: 50, pachaas: 50, sattar: 70, assi: 80, nabbe: 90,
  sau: 100, hazaar: 1000, hazar: 1000,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8, "नौ": 9,
  "दस": 10, "बीस": 20, "तीस": 30, "चालीस": 40, "पचास": 50, "साठ": 60, "सत्तर": 70, "अस्सी": 80, "नब्बे": 90,
  "सौ": 100, "हजार": 1000, "हज़ार": 1000,
};

// Units that must match for a number to count as supported. Other units aren't compared (§7.4.3).
const STRICT_UNITS: Record<string, string> = {
  percent: "percent", crore: "crore", crores: "crore", lakh: "lakh", lakhs: "lakh",
  rupees: "rupees", rupee: "rupees", rs: "rupees", rupaye: "rupees", pratishat: "percent", dollars: "dollars", dollar: "dollars",
};

export type FoundNumber = { value: string; unit: string | null };

// Words that join two numbers into a range; "x" stands for a Tamil- or Hindi-script word.
const RANGE_WORDS = new Set(["to", "from", "and", "or", "x"]);

const SYMBOL_UNITS: Record<string, string> = { rupeesign: "rupees", dollarsign: "dollars" };

/**
 * Every number in a text, as digits, with its strict unit: the word right after it ("5 lakh"),
 * or else a currency symbol before it ("₹500").
 */
export function numbersIn(text: string, { sourceWords = false } = {}): FoundNumber[] {
  const prepared = text
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/(\d)\.(\d)/g, "$1point$2")
    .replace(/₹\s*(?=\d)/g, " rupeesign ")
    .replace(/\$\s*(?=\d)/g, " dollarsign ")
    .split(/(\s+)/)
    .map((word) => {
      const value = sourceWords ? SOURCE_NUMBERS[word.toLowerCase().replace(/[^\p{L}\p{M}]/gu, "")] : undefined;
      if (value !== undefined) return String(value);
      // A word with no Latin letters or digits (Tamil or Hindi script) would vanish and let numbers either side merge.
      return /\S/.test(word) && !/[a-z0-9%]/i.test(word) ? "x" : word;
    })
    .join("");
  const tokens = heardTokens(prepared);
  const isNumber = (token: string | undefined): boolean => /^\d+(?:point\d+)?$/.test(token ?? "");
  const unitAt = (i: number): string | null => STRICT_UNITS[tokens[i + 1] ?? ""] ?? SYMBOL_UNITS[tokens[i - 1] ?? ""] ?? null;
  const found: FoundNumber[] = [];
  tokens.forEach((token, i) => {
    if (!isNumber(token)) return;
    let unit = unitAt(i);
    // In the sources, "from 21 to 19 percent" gives 21 the unit too: across connecting words only.
    if (!unit && sourceWords) {
      let j = i + 1;
      while (j < tokens.length && RANGE_WORDS.has(tokens[j] ?? "")) j += 1;
      if (j > i + 1 && isNumber(tokens[j])) unit = unitAt(j);
    }
    found.push({ value: token.replace("point", "."), unit });
  });
  return found;
}

const label = (n: FoundNumber): string => (n.unit ? `${n.value} ${n.unit}` : n.value);

function supported(n: FoundNumber, sources: FoundNumber[]): boolean {
  return sources.some((s) => Number(s.value) === Number(n.value) && (n.unit === null || s.unit === n.unit));
}

function sentenceWith(segment: Segment, value: string): string {
  const sentences = sentencesOf(stripMarkup(segment.text));
  const hit = sentences.find((s) => numbersIn(s).some((n) => n.value === value));
  return (hit ?? stripMarkup(segment.text)).slice(0, 200);
}

/**
 * §7.4: flags every talk number (other than 1) that the sources don't support, unless a flag on that
 * part already quotes it. Percentages and money must match the unit too, so "60 students" in the brief
 * never licenses "60 percent".
 */
export function numberGuard(flow: Flow, sources: readonly string[]): { flow: Flow; unverified: string[] } {
  const known = sources.flatMap((text) => numbersIn(text, { sourceWords: true }));
  const flags = [...flow.flags];
  const unverified: string[] = [];
  for (const segment of flow.segments) {
    for (const n of numbersIn(stripMarkup(segment.text))) {
      if (Number(n.value) === 1 || supported(n, known)) continue;
      if (!unverified.includes(label(n))) unverified.push(label(n));
      const quoted = flags.some((f) => f.segment_id === segment.id && f.quote && numbersIn(f.quote).some((q) => q.value === n.value));
      if (quoted) continue;
      flags.push({
        segment_id: segment.id,
        note: `Check this number: I couldn't find ${label(n)} in what you told me.`,
        quote: sentenceWith(segment, n.value),
      });
    }
  }
  return { flow: { ...flow, flags: flags.slice(0, 20) }, unverified };
}

/** The numbers in a short text (other than 1) that the sources don't support, as in §7.4. */
export function unsupportedNumbers(text: string, sources: readonly string[]): string[] {
  const known = sources.flatMap((source) => numbersIn(source, { sourceWords: true }));
  return numbersIn(text).filter((n) => Number(n.value) !== 1 && !supported(n, known)).map(label);
}

// Name guard (K3, after the manual test): names in the talk that the sources don't have become flags,
// as numbers do. "XYZ Corp" and "ABC Ltd" were invented for a brief that named no employer.
const NOT_NAMES = new Set(["I", "I'm", "I've", "I'll", "I'd", "OK", "Okay"]);
/** Lower case, letters and digits only: how terms and names are matched against the sources. */
export const squash = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

function nameLike(token: string, first: boolean): boolean {
  if (!token || NOT_NAMES.has(token)) return false;
  if (/^[A-Z0-9]{2,}$/.test(token) && /[A-Z]/.test(token)) return true; // XYZ, HOD, Q4
  if (/[a-z][A-Z]|\.[a-z]/.test(token) && /[a-z]/i.test(token)) return true; // MongoDB, Node.js, iPhone
  return !first && /^[A-Z][a-z]/.test(token);
}

/** Name-like runs of words in a text, with the sentence each is in. */
export function namesIn(text: string): { name: string; sentence: string }[] {
  const found: { name: string; sentence: string }[] = [];
  for (const sentence of sentencesOf(text)) {
    let run: string[] = [];
    const flush = () => { if (run.length) found.push({ name: run.join(" "), sentence }); run = []; };
    sentence.split(/\s+/).forEach((raw, i) => {
      const token = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").replace(/['’]s$/, "");
      if (nameLike(token, i === 0)) run.push(token);
      else flush();
      if (/[,;:]$/.test(raw)) flush();
    });
    flush();
  }
  return found;
}

/** A name is supported when its squashed form, or each of its words, is in the squashed sources. */
function nameSupported(name: string, sources: string): boolean {
  if (sources.includes(squash(name))) return true;
  const words = name.split(" ").map(squash).filter((w) => w.length > 1);
  return words.length > 0 && words.every((w) => sources.includes(w));
}

export function nameGuard(flow: Flow, sources: readonly string[]): { flow: Flow; unverified: string[] } {
  const known = squash(sources.join(" "));
  const flags = [...flow.flags];
  const unverified: string[] = [];
  for (const segment of flow.segments) {
    for (const { name, sentence } of namesIn(stripMarkup(segment.text))) {
      if (nameSupported(name, known) || unverified.includes(name)) continue;
      unverified.push(name);
      if (flags.some((f) => f.segment_id === segment.id && f.quote && squash(f.quote).includes(squash(name)))) continue;
      flags.push({ segment_id: segment.id, note: `Check this name: I couldn't find ${name} in what you told me.`, quote: sentence.slice(0, 200) });
    }
  }
  return { flow: { ...flow, flags: flags.slice(0, 20) }, unverified };
}

/** How many facts the sources hold: numbers (other than 1), names and the user's must-say terms. */
export function factCount(sources: readonly string[], keyTerms: readonly string[]): number {
  const numbers = sources.flatMap((s) => numbersIn(s, { sourceWords: true })).filter((n) => Number(n.value) !== 1);
  const names = sources.flatMap((s) => namesIn(s));
  return new Set([...numbers.map((n) => n.value), ...names.map((n) => squash(n.name)), ...keyTerms.map(squash)]).size;
}
