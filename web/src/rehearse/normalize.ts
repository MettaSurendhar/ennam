// Ported from docs/reference/listen-engine.js. Keep the behaviour and constants identical.

export const WINDOW = 8; // script words searched ahead of the pointer, one heard word at a time
export const SIM = 0.8; // similarity needed for words of 4+ characters; shorter words must match exactly
export const BIG_JUMP = 3; // an in-window match this far ahead must be confirmed by the next heard word
export const RUN = 3; // beyond the window, a jump needs this many heard words in a row matching the script
export const LOST_AFTER = 5; // unmatched heard words in a row before "Didn't catch that" and a wider search
export const REPAIR_BACK = 12; // how far behind the pointer a missed word can still be repaired
export const BACK = 40; // how far behind the pointer a re-read is looked for
export const COMPARE = 6; // words compared when deciding "re-read or jump ahead"
export const MIN_PACE_SECS = 10; // shorter runs don't get a pace (too little to judge)
export const PLAN_WPM = 130; // planning pace, used for targets when a talk has none
export const LINE_CATCHUP_AFTER = 3; // unplaced heard words before 2 words at a later line's start are enough to catch up (port only)
export const SWAP_MAX = 2; // content words a misheard stretch can stand in for, between two matched words (port only)

export const STOP = new Set((
  "a an the of to in on at is are was were be been being and or but it its this that thats these those " +
  "for with as by we our ours us i im ive my me you your youre so from into than then there their theyre " +
  "they them he she his her do does did done yes if each every also very just really all some any " +
  "can will would should could has have had about more most here what which who when where how lets let okay ok"
).split(" "));

// Negations change the meaning, so they are always judged, however short.
export const NEGATIONS = new Set(["not", "no", "never", "nothing", "none", "nobody", "nowhere", "cannot", "cant", "dont",
  "doesnt", "didnt", "isnt", "arent", "wasnt", "werent", "wont", "wouldnt", "shouldnt", "couldnt"]);

export const FILLERS = new Set(["um", "umm", "uh", "uhh", "er", "erm", "ah", "hmm", "basically", "actually", "literally"]);

// Words people add around numbers. Ignored when not expected, so they never count as "lost".
export const IGNORE = new Set(["percent", "rupees", "rupee", "rs", "dollars", "dollar"]);

const NUM = new Map<string, number>(Object.entries({
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100, thousand: 1000,
}));
const TENS = new Set([20, 30, 40, 50, 60, 70, 80, 90]);

const clean = (raw: string): string =>
  String(raw).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[’'`]/g, "");

const numValue = (word: string): number | null => NUM.get(word) ?? null;

export function normWord(raw: string): string {
  let x = clean(raw);
  if (/^[a-z]+(?:-[a-z]+)+$/.test(x)) {
    const parts = x.split("-");
    if (parts.every((p) => NUM.has(p))) return String(parts.reduce((sum, p) => sum + (NUM.get(p) ?? 0), 0));
  }
  x = x.replace(/[^a-z0-9]/g, "");
  const value = numValue(x);
  return value === null ? x : String(value);
}

type NumState = "unit" | "teen" | "tens" | "hundred" | "thousand" | "and" | null;

/**
 * Spoken numbers become digits: "four hundred and twelve" -> "412", "sixty five" -> "65",
 * "two thousand five hundred" -> "2500". Runs that don't form one number stay apart:
 * "twenty twenty six" -> "20" "26". Input: raw words; output: raw words with number runs replaced.
 */
export function numberWordsToDigits(rawWords: string[]): string[] {
  const out: string[] = [];
  let total = 0;
  let chunk = 0;
  let last: NumState = null;
  const flush = (): void => {
    if (last !== null) out.push(String(total + chunk));
    total = 0;
    chunk = 0;
    last = null;
  };
  const fresh = (): boolean => last === null || last === "hundred" || last === "thousand" || last === "and";
  for (let i = 0; i < rawWords.length; i++) {
    const raw = rawWords[i] ?? "";
    const w = clean(raw).replace(/[^a-z]/g, "");
    const v = numValue(w);
    if (w === "and" && (last === "hundred" || last === "thousand")) {
      const next = clean(rawWords[i + 1] ?? "").replace(/[^a-z]/g, "");
      const nextValue = numValue(next);
      if (nextValue !== null && nextValue < 100) { last = "and"; continue; }
    }
    if (v === null) { flush(); out.push(raw); continue; }
    if (v === 0) { flush(); out.push("0"); continue; }
    if (v === 1000) { total += (chunk || 1) * 1000; chunk = 0; last = "thousand"; continue; }
    if (v === 100) {
      if ((last === "unit" || last === "teen" || last === "tens") && chunk < 100) chunk *= 100;
      else { flush(); chunk = 100; }
      last = "hundred";
      continue;
    }
    if (TENS.has(v)) {
      if (!(fresh() && chunk % 100 === 0)) flush();
      chunk += v; last = "tens"; continue;
    }
    if (v >= 10) {
      if (!(fresh() && chunk % 100 === 0)) flush();
      chunk += v; last = "teen"; continue;
    }
    if (!(last === "tens" || (fresh() && chunk % 100 === 0))) flush();
    chunk += v; last = "unit";
  }
  flush();
  return out;
}

// Digits a recogniser splits: "60" "5" -> "65".
export function mergeNumbers(tokens: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const a = tokens[i] ?? "";
    const b = tokens[i + 1];
    if (/^\d+$/.test(a) && TENS.has(Number(a)) && b !== undefined && /^[1-9]$/.test(b)) {
      out.push(String(Number(a) + Number(b)));
      i++;
    } else {
      out.push(a);
    }
  }
  return out;
}

export function heardTokens(text: string | null | undefined): string[] {
  const raw = String(text || "").replace(/%/g, " percent ").split(/[\s/]+/).filter(Boolean)
    .flatMap((w) => (/^[a-z]+(?:-[a-z]+)+$/i.test(w) && clean(w).split("-").every((p) => NUM.has(p)) ? clean(w).split("-") : [w]));
  return mergeNumbers(numberWordsToDigits(raw).map(normWord).filter(Boolean));
}

function lev(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min((prev[j] ?? 0) + 1, (cur[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length] ?? 0;
}

const simCache = new Map<string, boolean>();
export function similar(a: string, b: string): boolean {
  if (a === b) return true;
  if (/^\d+$/.test(a) && /^\d+$/.test(b)) return Number(a) === Number(b);
  if (a.length <= 3 || b.length <= 3) return false;
  const longer = Math.max(a.length, b.length);
  // Can't reach SIM. The epsilon is a documented difference from the reference, where (1 − 0.8) × 5
  // is 0.9999… and so wrongly rejects a 5-letter word with one letter missing ("bilt" for "built").
  if (Math.abs(a.length - b.length) > (1 - SIM) * longer + 1e-9) return false;
  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  let hit = simCache.get(key);
  if (hit === undefined) {
    if (simCache.size > 50000) simCache.clear();
    hit = 1 - lev(a, b) / longer >= SIM;
    simCache.set(key, hit);
  }
  return hit;
}

// A rough sound key: consonants after the first letter, doubles collapsed. "roll" and "role" both give "rl".
export function soundKey(word: string): string {
  const s = word.replace(/ph/g, "f").replace(/ck/g, "k").replace(/c(?=[eiy])/g, "s").replace(/[cq]/g, "k")
    .replace(/x/g, "ks").replace(/z/g, "s");
  return (s.charAt(0) + s.slice(1).replace(/[aeiouyhw]/g, "")).replace(/(.)\1+/g, "$1");
}

/** Port only (REHEARSAL.md §6.1): words of 4+ letters that sound the same, as recognisers swap spellings. */
export function soundsAlike(a: string, b: string): boolean {
  if (a.length < 4 || b.length < 4 || /\d/.test(a + b)) return false;
  const key = soundKey(a);
  return key.length >= 2 && key === soundKey(b);
}

export function findSeq(hay: string[], needle: string[], from = 0): number {
  if (!needle.length) return -1;
  for (let i = from; i + needle.length <= hay.length; i++) {
    if (needle.every((x, k) => hay[i + k] === x)) return i;
  }
  return -1;
}
