// Code tidies the delivery marks of a part the AI wrote, instead of rejecting the talk for them
// (docs/AI.md §7.1). Only marks are dropped, never words: stress beyond 2 per sentence or 4 per part,
// slow marks after the first, and full pauses after the first (which become short pauses).
export const STRESS_PER_SENTENCE = 2;
export const STRESS_PER_PART = 4;

export function tidyMarks(text: string): string {
  let stressInPart = 0;
  let slowSeen = false;
  let fullSeen = false;
  // Split after . ! ? and keep the spaces, so the text joins back exactly.
  return text.split(/(?<=[.!?])(\s+)/).map((piece) => {
    if (/^\s+$/.test(piece)) return piece;
    let stressInSentence = 0;
    return piece
      .replace(/\*([^*~]+)\*/g, (mark, inner: string) => {
        if (stressInSentence >= STRESS_PER_SENTENCE || stressInPart >= STRESS_PER_PART) return inner;
        stressInSentence += 1;
        stressInPart += 1;
        return mark;
      })
      .replace(/~([^*~]+)~/g, (mark, inner: string) => {
        if (slowSeen) return inner;
        slowSeen = true;
        return mark;
      })
      .replace(/\/\//g, () => {
        if (fullSeen) return "/";
        fullSeen = true;
        return "//";
      });
  }).join("");
}
