import { normWord } from "../rehearse/normalize";
import { parseMarks } from "../rehearse/script";

// The words Ennam inserted in a part (K6, DESIGN.md §9): every word of the new text that isn't in the longest
// common run of words with the old text. Compared as spoken words, so a changed mark or comma isn't an insert.

export const wordsOf = (text: string): string[] => parseMarks(text).flatMap((t) => ("word" in t ? [t.word] : []));

/** Indexes of the inserted words in `after`, as the Draft renders its words (wordsOf). */
export function insertedWords(before: string, after: string): Set<number> {
  const a = wordsOf(before).map(normWord);
  const b = wordsOf(after).map(normWord);
  // Longest common subsequence, table from the end so the walk below goes forwards.
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      lcs[i]![j] = a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
    }
  }
  const inserted = new Set<number>();
  let i = 0;
  let j = 0;
  while (j < b.length) {
    if (i < a.length && a[i] === b[j]) { i += 1; j += 1; }
    else if (i < a.length && lcs[i + 1]![j]! >= lcs[i]![j + 1]!) i += 1;
    else { inserted.add(j); j += 1; }
  }
  return inserted;
}
