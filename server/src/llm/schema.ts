import { z } from "zod";

export const segmentSchema = z.object({
  id: z.string().regex(/^s\d+$/),
  kind: z.enum(["opening", "point", "closing"]),
  title: z.string().trim().min(1).max(80),
  text: z.string().trim().min(1),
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
  segments: z.array(segmentSchema).min(3).max(8),
  questions: z.array(z.string().trim().min(1)).max(20),
  flags: z.array(z.object({
    segment_id: z.string().regex(/^s\d+$/),
    note: z.string().trim().min(1).max(200),
  })).max(20),
}).refine((flow) => flow.segments.some((segment) => segment.kind === "opening"))
  .refine((flow) => flow.segments.some((segment) => segment.kind === "closing"))
  .refine((flow) => flow.segments.filter((segment) => segment.kind === "point").length >= 3)
  .refine((flow) => flow.segments.filter((segment) => segment.kind === "point").length <= 6)
  .refine((flow) => flow.segments.filter((segment, index) => index === 0 && segment.kind === "opening").length === 1)
  .refine((flow) => flow.segments.filter((segment, index) => index === flow.segments.length - 1 && segment.kind === "closing").length === 1)
  .refine((flow) => new Set(flow.segments.map((segment) => segment.id)).size === flow.segments.length)
  .refine((flow) => flow.flags.every((flag) => flow.segments.some((segment) => segment.id === flag.segment_id)));

export type Flow = z.infer<typeof flowSchema>;
