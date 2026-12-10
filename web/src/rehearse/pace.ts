// Pace in plain words (REHEARSAL.md §8): "words a minute" means little to most speakers, so pace is
// said as too fast, good or too slow, and compared in time: how long you took against how long a
// calm pace takes for the same words.
import { PLAN_WPM } from "./normalize";

export const PACE_LOW = 100;
export const PACE_HIGH = 165;

export type PaceWord = "Too fast" | "Good pace" | "Too slow";

export function paceWord(wpm: number): PaceWord {
  return wpm > PACE_HIGH ? "Too fast" : wpm < PACE_LOW ? "Too slow" : "Good pace";
}

/** One word for the stage: "Fast", "Good" or "Slow". */
export const paceShort = (wpm: number): string => ({ "Too fast": "Fast", "Good pace": "Good", "Too slow": "Slow" })[paceWord(wpm)];

/** How long these words take at a calm pace (130 words a minute), in seconds. */
export const calmSecs = (words: number): number => (words * 60) / PLAN_WPM;

const clock = (s: number): string => {
  const r = Math.max(0, Math.round(s));
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
};

/**
 * The report's pace wording, in plain words. scoreRun keeps the reference engine's wording
 * ("N words a minute"), which parity.test.ts checks; this rewrites only the pace sentences after it.
 */
export function plainPace<R extends { wpm: number | null; why: { pace: string }; remarks: { good: boolean; text: string }[] }>(report: R, secs: number, spoken: number): R {
  if (report.wpm === null) return report;
  const took = `${clock(secs)} for what takes about ${clock(calmSecs(spoken))} at a calm pace`;
  const remark = (text: string): string =>
    /^You rushed at \d+ words a minute/.test(text) ? `You rushed: ${took}. Slow down, and stop at every pause dot.`
      : /^You went slowly, at \d+ words a minute/.test(text) ? `You went slowly: ${took}. Two more runs will make it smoother.`
        : text;
  return {
    ...report,
    why: { ...report.why, pace: `${paceWord(report.wpm)}: you took ${took}.` },
    remarks: report.remarks.map((r) => ({ ...r, text: remark(r.text) })),
  };
}
