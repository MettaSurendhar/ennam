import { z } from "zod";

// A run's numbers and script text (REHEARSAL.md §9). Nothing heard is accepted: slips are script
// text, and filler words come from a short fixed list.
export const segmentId = z.string().regex(/^s\d+$/);
const fillerWord = z.enum(["um", "umm", "uh", "uhh", "er", "erm", "ah", "hmm", "basically", "actually", "literally"]);
const timeList = z.array(z.number().min(0).max(3_600_000).nullable()).max(5000);

// A run's full report, so it can be opened again on any device (REHEARSAL.md §9.1). It holds the
// talk's words, the score and the delivery numbers. Nothing heard: the review has no "heard" field
// (strict), filler words come from the fixed list, and there's no audio.
const MAX_REPORT_CHARS = 400_000;
export const savedReportSchema = z.object({
  v: z.literal(1),
  focus_segment_id: segmentId.nullable(),
  focus_label: z.string().max(200),
  secs: z.number().min(0).max(3600),
  script: z.object({ words: z.array(z.record(z.string(), z.unknown())).max(5000), segs: z.array(z.record(z.string(), z.unknown())).max(50) }).strict(),
  report: z.object({ fillers: z.object({ total: z.number().int().min(0), top: z.array(z.object({ word: fillerWord, count: z.number().int().min(1) })).max(5) }).strict() }).passthrough(),
  delivery: z.object({ pauses: z.array(z.record(z.string(), z.unknown())).max(500), slows: z.array(z.record(z.string(), z.unknown())).max(500) }).strict(),
  review: z.object({
    source: z.enum(["pass", "live"]),
    why: z.string().max(300).optional(),
    times: z.object({ saidAt: timeList, endAt: timeList }).strict(),
    stress: z.array(z.record(z.string(), z.unknown())).max(500).nullable(),
    lines: z.array(z.record(z.string(), z.unknown())).max(500).nullable(),
    pace: z.array(z.record(z.string(), z.unknown())).max(50),
    speechSecs: z.number().min(0).nullable(),
  }).strict().nullable(),
}).strict().refine((r) => JSON.stringify(r).length <= MAX_REPORT_CHARS, "The report is too large.");
export const metricsSchema = z.object({
  v: z.literal(2),
  mode: z.enum(["listen", "clock"]),
  sample: z.boolean().optional(),
  focus_segment_id: segmentId.nullable(),
  duration_ms: z.number().int().min(0).max(3_600_000),
  wpm: z.number().int().min(0).max(400).nullable(),
  score: z.number().int().min(0).max(100),
  parts: z.object({ accuracy: z.number().min(0).max(55), key_terms: z.number().min(0).max(15), pace: z.number().min(0).max(15), fluency: z.number().min(0).max(15), timing: z.number().min(0).max(15) }),
  max: z.object({ accuracy: z.number().int().min(0).max(55), key_terms: z.number().int().min(0).max(15) }),
  coverage: z.number().min(0).max(1),
  key_terms: z.array(z.object({ term: z.string().trim().min(1).max(60), said: z.boolean() })).max(12),
  fillers: z.object({
    total: z.number().int().min(0).max(10_000),
    top: z.array(z.object({ word: fillerWord, count: z.number().int().min(1).max(10_000) })).max(5),
  }),
  slips: z.array(z.object({ segment_id: segmentId, text: z.string().max(120) })).max(10),
  per_segment: z.array(z.object({ segment_id: segmentId, said: z.number().int().min(0), total: z.number().int().min(0) })).max(12),
}).strict();
