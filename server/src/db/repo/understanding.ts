import crypto from "node:crypto";
import { z } from "zod";
import type { EnnamDatabase } from "../index.js";

// What Ennam understood from a brief (K2), kept with the talk so it survives a reload and opens on another
// device. It belongs to one brief: `brief_sha` says which, so a changed brief shows it as out of date.

const questionSchema = z.object({ id: z.string(), text: z.string(), why: z.string() });

export const storedUnderstandingSchema = z.object({
  summary: z.string(),
  title: z.string().nullable(),
  key_terms: z.array(z.string()),
  questions: z.array(questionSchema),
  answers: z.record(z.string(), z.string()),
  skipped: z.array(z.string()),
  brief_sha: z.string(),
});

export type StoredUnderstanding = z.infer<typeof storedUnderstandingSchema>;

export const briefSha = (brief: string): string => crypto.createHash("sha256").update(brief.trim()).digest("hex");

export function getUnderstanding(db: EnnamDatabase, sessionId: string): StoredUnderstanding | null {
  const row = db.prepare("SELECT understanding_json FROM sessions WHERE id = ?").get(sessionId) as { understanding_json: string | null } | undefined;
  if (!row?.understanding_json) return null;
  const parsed = storedUnderstandingSchema.safeParse(JSON.parse(row.understanding_json));
  return parsed.success ? parsed.data : null;
}

export function setUnderstanding(db: EnnamDatabase, sessionId: string, value: StoredUnderstanding): void {
  db.prepare("UPDATE sessions SET understanding_json = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(value), sessionId);
}
