import crypto from "node:crypto";
import { z } from "zod";
import type { EnnamDatabase } from "../index.js";

// What Ennam understood from a brief (K2), kept with the talk so it survives a reload and opens on another
// device. It belongs to one brief and one set of files: `brief_sha` holds both hashes ("brief:files"),
// so a changed brief, or a file added, removed or changed, shows it as out of date.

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

const sha = (text: string): string => crypto.createHash("sha256").update(text).digest("hex");

export const briefSha = (brief: string): string => sha(brief.trim());

/** The files Ennam read, as one hash: adding, removing or changing a file gives a new one. */
export const filesSha = (materials: readonly { name: string; text: string }[]): string =>
  sha(materials.map((m) => `${m.name}\u0000${m.text}`).join("\u0001"));

/** What a reading is about: the brief and the files, as "brief:files". */
export const readingSha = (brief: string, materials: readonly { name: string; text: string }[]): string =>
  `${briefSha(brief)}:${filesSha(materials)}`;

/** What changed since Ennam read, if anything. An older reading kept only the brief's hash, so its files count as unchanged. */
export function changedSince(stored: string, brief: string, materials: readonly { name: string; text: string }[]): "brief" | "files" | null {
  const [briefPart, filesPart] = stored.split(":");
  if (briefPart !== briefSha(brief)) return "brief";
  if (filesPart !== undefined && filesPart !== filesSha(materials)) return "files";
  return null;
}

export function getUnderstanding(db: EnnamDatabase, sessionId: string): StoredUnderstanding | null {
  const row = db.prepare("SELECT understanding_json FROM sessions WHERE id = ?").get(sessionId) as { understanding_json: string | null } | undefined;
  if (!row?.understanding_json) return null;
  const parsed = storedUnderstandingSchema.safeParse(JSON.parse(row.understanding_json));
  return parsed.success ? parsed.data : null;
}

export function setUnderstanding(db: EnnamDatabase, sessionId: string, value: StoredUnderstanding): void {
  db.prepare("UPDATE sessions SET understanding_json = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(value), sessionId);
}
