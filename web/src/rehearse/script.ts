// Ported from docs/reference/listen-engine.js. Keep the behaviour identical.
import { NEGATIONS, STOP, findSeq, normWord } from "./normalize";
import type { Script, ScriptLine, ScriptSegment, ScriptWord, SegmentInput } from "./types";

export type MarkToken = { pause: "/" | "//" } | { word: string; stress: boolean; slow: boolean };

// Same marks as the app: *stress*, ~slow~, " / " short pause, " // " full pause.
export function parseMarks(text: string | null | undefined): MarkToken[] {
  const out: MarkToken[] = [];
  let stress = false;
  let slow = false;
  const re = /\/\/|\/|\*|~|[^\s/*~]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(String(text || "")))) {
    const v = m[0];
    if (v === "*") { stress = !stress; continue; }
    if (v === "~") { slow = !slow; continue; }
    if (v === "//" || v === "/") { out.push({ pause: v }); continue; }
    const prev = out[out.length - 1];
    if (!/[\p{L}\p{N}]/u.test(v) && prev && "word" in prev) { prev.word += v; continue; }
    out.push({ word: v, stress, slow });
  }
  return out;
}

export const textTokens = (text: string): string[] =>
  parseMarks(text).flatMap((t) => ("word" in t ? [normWord(t.word)] : [])).filter(Boolean);

/**
 * segments: in talk order (one segment for a "Practise this part" run).
 * keyTerms: must-say terms for the talk; their words are never treated as small.
 */
export function buildScript(segments: SegmentInput[], keyTerms: string[] = []): Script {
  const words: ScriptWord[] = [];
  const segs: ScriptSegment[] = [];
  segments.forEach((seg, si) => {
    const start = words.length;
    const lines: ScriptLine[] = [{ gapBefore: false, words: [] }];
    for (const t of parseMarks(seg.text)) {
      const line = lines[lines.length - 1]!;
      if ("pause" in t) {
        if (line.words.length) lines.push({ gapBefore: t.pause === "//", words: [] });
        else if (t.pause === "//") line.gapBefore = true;
        continue;
      }
      words.push({ i: words.length, raw: t.word, n: normWord(t.word), seg: si, segmentId: seg.id, stress: t.stress, slow: t.slow, small: false });
      line.words.push(words.length - 1);
    }
    segs.push({ segmentId: seg.id, title: seg.title, role: seg.role || null, start, end: words.length, lines: lines.filter((l) => l.words.length) });
  });

  const flat = words.map((w) => w.n);
  const inTerm = new Set<number>();
  for (const term of keyTerms) {
    const seq = textTokens(term);
    for (let a = findSeq(flat, seq); a >= 0; a = findSeq(flat, seq, a + 1)) seq.forEach((_, k) => inTerm.add(a + k));
  }
  for (const w of words) {
    const short = w.n.length <= 2 && !/\d/.test(w.n);
    w.small = !w.n || (!inTerm.has(w.i) && !NEGATIONS.has(w.n) && (STOP.has(w.n) || short));
  }
  return { words, segs };
}

/** Where each phrase (line) starts: the matcher can catch up there (REHEARSAL.md §6.1). */
export const lineStartsOf = (script: Script): Set<number> =>
  new Set(script.segs.flatMap((g) => g.lines.flatMap((l) => (l.words[0] === undefined ? [] : [l.words[0]]))));
