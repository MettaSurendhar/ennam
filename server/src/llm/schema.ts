import { z } from "zod";
import { ROLES } from "./profile.js";

// Flow schema v2 (docs/AI.md §4). Every new field is optional, so older talks stay valid.
// Change web/src/api/types.ts in the same commit.
const termSchema = z.string().trim().min(1).max(60);

export const segmentSchema = z.object({
  id: z.string().regex(/^s\d+$/),
  kind: z.enum(["opening", "point", "closing"]),
  role: z.enum(ROLES).optional(),
  title: z.string().trim().min(1).max(80),
  text: z.string().trim().min(1),
  key_terms: z.array(termSchema).max(6).optional(),
  edited_by_user: z.boolean().optional(),
  slide_hint: z.number().int().positive().nullable(),
  delivery: z.object({
    pace: z.enum(["slow", "normal", "fast"]),
    cue: z.string().trim().min(1).max(200),
  }),
});

export const flowSchema = z.object({
  title: z.string().trim().min(1).max(120),
  language: z.literal("en"),
  target_seconds: z.number().int().positive().nullable(),
  segments: z.array(segmentSchema).min(3).max(10),
  key_terms: z.array(termSchema).max(12).optional(),
  // Models leave out empty lists; a missing list means none.
  questions: z.array(z.string().trim().min(1)).max(20).default([]),
  flags: z.array(z.object({
    segment_id: z.string().regex(/^s\d+$/),
    note: z.string().trim().min(1).max(200),
    quote: z.string().trim().min(1).max(200).optional(),
  })).max(20).default([]),
}).refine((flow) => flow.segments[0]?.kind === "opening", "The first part must be the opening.")
  .refine((flow) => flow.segments.at(-1)?.kind === "closing", "The last part must be the closing.")
  .refine((flow) => {
    const points = flow.segments.filter((s) => s.kind === "point").length;
    return points >= 1 && points <= 8;
  }, "There must be 1 to 8 points.")
  .refine((flow) => flow.segments[0]?.role === undefined || flow.segments[0].role === "hook", "The first part's role must be hook.")
  .refine((flow) => flow.segments.at(-1)?.role === undefined || flow.segments.at(-1)?.role === "close", "The last part's role must be close.")
  .refine((flow) => new Set(flow.segments.map((s) => s.id)).size === flow.segments.length, "Segment ids must be unique.")
  .refine((flow) => flow.flags.every((flag) => flow.segments.some((s) => s.id === flag.segment_id)), "Every flag must name a part of the talk.");

export type Flow = z.infer<typeof flowSchema>;
export type Segment = Flow["segments"][number];
