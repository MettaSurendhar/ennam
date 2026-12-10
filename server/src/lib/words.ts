// Word functions shared with the rehearsal (docs/AI.md §7.3), copied from web/src/rehearse/normalize.ts,
// which matches docs/reference/listen-engine.js. Keep the two copies in step.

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

/** Spoken numbers become digits: "four hundred and twelve" -> "412"; "twenty twenty six" -> "20" "26". */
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
      const nextValue = numValue(clean(rawWords[i + 1] ?? "").replace(/[^a-z]/g, ""));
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

export function findSeq(hay: string[], needle: string[], from = 0): number {
  if (!needle.length) return -1;
  for (let i = from; i + needle.length <= hay.length; i++) {
    if (needle.every((x, k) => hay[i + k] === x)) return i;
  }
  return -1;
}
