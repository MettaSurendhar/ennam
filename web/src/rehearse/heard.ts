// Ported from docs/reference/listen-engine.js. Keep the behaviour identical.
import { heardTokens, similar } from "./normalize";
import type { RecognitionResult } from "./types";

// Does `next` restate `prev` (same opening words, possibly corrected) with more words after it?
export function restates(prev: string, next: string): boolean {
  const a = heardTokens(prev);
  const b = heardTokens(next);
  if (!a.length || b.length < a.length - 1) return false;
  const n = Math.min(a.length, 6);
  let same = 0;
  for (let i = 0; i < n; i++) {
    const bi = b[i];
    if (bi !== undefined && similar(a[i] ?? "", bi)) same++;
  }
  return same / n >= 0.6;
}

/**
 * results: one recognition session's results, in order.
 * Desktop browsers send distinct phrases: join them all, repeats included.
 * Chrome on Android (cumulative: true) may resend earlier words, sometimes corrected,
 * followed by new ones: such a result replaces the one before it.
 */
export function collectHeard(results: RecognitionResult[], { cumulative = false }: { cumulative?: boolean } = {}): string {
  const texts = results.map((r) => String(r.transcript || "").trim()).filter(Boolean);
  if (!cumulative) return texts.join(" ");
  const kept: string[] = [];
  for (const t of texts) {
    const prev = kept[kept.length - 1];
    if (prev !== undefined && restates(prev, t)) kept[kept.length - 1] = t;
    else kept.push(t);
  }
  return kept.join(" ");
}
