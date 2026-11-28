import type { Segment } from "../api/types";
import { parseMarkup, type MarkupToken } from "./markup";

export type WordTiming = {
  segmentId: string;
  segmentIndex: number;
  wordIndex: number;
  text: string;
  startMs: number;
  endMs: number;
  stressed: boolean;
  slow: boolean;
};

export type SegmentTiming = {
  segmentId: string;
  segmentIndex: number;
  startMs: number;
  endMs: number;
  durationMs: number;
};

export type RehearsalTimeline = {
  words: WordTiming[];
  segments: SegmentTiming[];
  durationMs: number;
};

const AVG_LENGTH = 5.5;
const PACE_FACTOR = { slow: 0.85, normal: 1, fast: 1.15 } as const;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function cleanWord(value: string): string {
  return value.replace(/[.,!?;:]$/g, "");
}

function punctuationMs(value: string): number {
  if (/[,，]$/.test(value)) return 250;
  if (/[.!?]$/.test(value)) return 450;
  if (/[:;]$/.test(value)) return 300;
  return 0;
}

export function buildTimeline(segments: Segment[], wpm: number): RehearsalTimeline {
  const safeWpm = clamp(wpm, 100, 180);
  let clock = 0;
  const words: WordTiming[] = [];
  const segmentTimings: SegmentTiming[] = [];

  segments.forEach((segment, segmentIndex) => {
    const segmentStart = clock;
    const parsed = parseMarkup(segment.text);
    if (!parsed.ok) throw new Error(parsed.error);

    const paceFactor = PACE_FACTOR[segment.delivery.pace];
    const baseMs = 60000 / (safeWpm * paceFactor);

    parsed.tokens.forEach((token: MarkupToken) => {
      if (token.type === "shortPause") {
        clock += 400;
        return;
      }
      if (token.type === "longPause") {
        clock += 900;
        return;
      }

      const stressed = token.type === "stress";
      const slow = token.type === "slow";
      const tokenWords = token.type === "text" || stressed || slow
        ? token.text.trim().split(/\s+/).filter(Boolean)
        : [];

      tokenWords.forEach((rawWord) => {
        const length = cleanWord(rawWord).length;
        let duration = baseMs * clamp(0.6 + 0.4 * (length / AVG_LENGTH), 0.6, 1.8);
        if (stressed) duration *= 1.15;
        if (slow) duration *= 1.35;
        duration += punctuationMs(rawWord);

        const startMs = clock;
        clock += duration;
        words.push({
          segmentId: segment.id,
          segmentIndex,
          wordIndex: words.filter((word) => word.segmentId === segment.id).length,
          text: rawWord,
          startMs,
          endMs: clock,
          stressed,
          slow,
        });
      });
    });

    if (segmentIndex < segments.length - 1) clock += 600;
    segmentTimings.push({
      segmentId: segment.id,
      segmentIndex,
      startMs: segmentStart,
      endMs: clock,
      durationMs: clock - segmentStart,
    });
  });

  return { words, segments: segmentTimings, durationMs: clock };
}

export function getWordAtTime(timeline: RehearsalTimeline, elapsedMs: number): WordTiming | undefined {
  if (elapsedMs < 0) return undefined;
  return timeline.words.find((word) => elapsedMs >= word.startMs && elapsedMs < word.endMs);
}

export function seekSegment(timeline: RehearsalTimeline, segmentIndex: number): number {
  if (segmentIndex < 0) return 0;
  const segment = timeline.segments[clamp(segmentIndex, 0, timeline.segments.length - 1)];
  return segment?.startMs ?? timeline.durationMs;
}
