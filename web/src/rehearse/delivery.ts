// Delivery checks from word timing (REHEARSAL.md §6.2). The engines give Ennam words, not sound,
// so only what timing can show is judged: full pauses ("//", the marigold dot) and slow phrases
// (~slow~). Short pauses are too short to time; stress needs the sound itself and is guidance only.
import type { Script, WordState } from "./types";

export const PAUSE_MIN_MS = 600; // a full pause: at least this gap before the next line starts
export const SLOW_RATIO = 1.15; // a slow phrase: at least this much slower per word than your usual
const BREATH_MS = 1000; // gaps longer than this aren't part of your usual pace

export type PauseMark = { after: number; before: number };
export type SlowMark = { start: number; end: number };
export type DeliveryMarks = { pauses: PauseMark[]; slows: SlowMark[] };
export type Judged = "held" | "rushed" | "open";
export type DeliveryResult = {
  pauses: { mark: PauseMark; status: Judged; gapMs: number | null }[];
  slows: { mark: SlowMark; status: Judged; ratio: number | null }[];
};

export function deliveryMarks(script: Script): DeliveryMarks {
  const pauses: PauseMark[] = [];
  for (const g of script.segs) {
    g.lines.forEach((line, li) => {
      const next = g.lines[li + 1];
      const after = line.words[line.words.length - 1];
      const before = next?.words[0];
      if (next?.gapBefore && after !== undefined && before !== undefined) pauses.push({ after, before });
    });
  }
  const slows: SlowMark[] = [];
  const words = script.words;
  for (let i = 0; i < words.length; i++) {
    if (!words[i]!.slow) continue;
    let j = i;
    while (j + 1 < words.length && words[j + 1]!.slow && words[j + 1]!.seg === words[i]!.seg) j++;
    slows.push({ start: i, end: j });
    i = j;
  }
  return { pauses, slows };
}

/** Word indices that start a line after a full pause: timing across them isn't speaking pace. */
export const pauseBoundariesOf = (marks: DeliveryMarks): Set<number> => new Set(marks.pauses.map((p) => p.before));

/** Your usual time per word: the span of what you said, minus breaths, over the words in it. */
export function usualMsPerWord(saidAt: (number | undefined)[]): number | null {
  const said = saidAt.flatMap((t, i) => (t === undefined ? [] : [{ i, t }]));
  if (said.length < 6) return null;
  let span = 0;
  let steps = 0;
  for (let k = 1; k < said.length; k++) {
    const gap = said[k]!.t - said[k - 1]!.t;
    if (gap > BREATH_MS) continue;
    span += gap;
    steps += said[k]!.i - said[k - 1]!.i;
  }
  const per = steps > 0 ? span / steps : 0;
  return per > 0 ? per : null;
}

function judgePause(mark: PauseMark, saidAt: (number | undefined)[], states: WordState[], endAt: (number | undefined)[]): DeliveryResult["pauses"][number] {
  const a = endAt[mark.after] ?? saidAt[mark.after];
  const b = saidAt[mark.before];
  if (a === undefined || b === undefined || states[mark.after] !== "ok" || states[mark.before] !== "ok") return { mark, status: "open", gapMs: null };
  const gapMs = b - a;
  return { mark, status: gapMs >= PAUSE_MIN_MS ? "held" : "rushed", gapMs };
}

function judgeSlow(mark: SlowMark, saidAt: (number | undefined)[], states: WordState[], boundaries: ReadonlySet<number>, usual: number | null): DeliveryResult["slows"][number] {
  const open = { mark, status: "open" as Judged, ratio: null };
  const next = mark.end + 1;
  const nextCounts = next < states.length && !boundaries.has(next);
  // Wait for the word after the phrase, unless the phrase ends the talk or a full pause follows it.
  if (nextCounts && saidAt[next] === undefined && states[next] === "up") return open;
  if (!states.slice(mark.start, next).every((s) => s === "ok" || s === "skip")) return open;
  // Time it from the word before to the word after, when they're spoken in the same breath.
  const from = mark.start > 0 && !boundaries.has(mark.start) && saidAt[mark.start - 1] !== undefined ? mark.start - 1 : mark.start;
  const to = nextCounts && saidAt[next] !== undefined ? next : mark.end;
  const a = saidAt[from];
  const b = saidAt[to];
  if (usual === null || a === undefined || b === undefined || to <= from) return open;
  const ratio = (b - a) / (to - from) / usual;
  return { mark, status: ratio >= SLOW_RATIO ? "held" : "rushed", ratio };
}

/**
 * saidAt: when each script word was first heard, on the run's own clock (ms, pauses excluded).
 * endAt: when each word ended, where the engine knows it (Deepgram): a pause is then timed from
 * the end of the line's last word, not its start.
 */
export function judgeDelivery(marks: DeliveryMarks, saidAt: (number | undefined)[], states: WordState[], endAt: (number | undefined)[] = []): DeliveryResult {
  const usual = usualMsPerWord(saidAt);
  const boundaries = pauseBoundariesOf(marks);
  return {
    pauses: marks.pauses.map((m) => judgePause(m, saidAt, states, endAt)),
    slows: marks.slows.map((m) => judgeSlow(m, saidAt, states, boundaries, usual)),
  };
}
