import type { EnnamDatabase } from "../index.js";
import { createId } from "../../lib/ids.js";
import { touchSession } from "./sessions.js";

export type MaterialKind = "pdf" | "pptx" | "docx" | "md" | "txt" | "image";
export type MaterialSummary = { id: string; name: string; kind: MaterialKind; words: number; created_at: string };

export function listMaterials(db: EnnamDatabase, sessionId: string): MaterialSummary[] {
  return db.prepare(`
    SELECT id, name, kind, words, created_at FROM materials
    WHERE session_id = ?
    ORDER BY created_at ASC, rowid ASC
  `).all(sessionId) as MaterialSummary[];
}

/** The text of every file, for the draft's context. */
export function listMaterialTexts(db: EnnamDatabase, sessionId: string): { name: string; text: string }[] {
  return db.prepare(`
    SELECT name, text FROM materials
    WHERE session_id = ?
    ORDER BY created_at ASC, rowid ASC
  `).all(sessionId) as { name: string; text: string }[];
}

export function addMaterial(
  db: EnnamDatabase,
  sessionId: string,
  input: { name: string; kind: MaterialKind; text: string; words: number },
): MaterialSummary {
  const id = createId();
  db.prepare(`
    INSERT INTO materials (id, session_id, name, kind, text, words)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, sessionId, input.name, input.kind, input.text, input.words);
  touchSession(db, sessionId);
  return db.prepare("SELECT id, name, kind, words, created_at FROM materials WHERE id = ?").get(id) as MaterialSummary;
}

export function deleteMaterial(db: EnnamDatabase, sessionId: string, materialId: string): boolean {
  const result = db.prepare("DELETE FROM materials WHERE id = ? AND session_id = ?").run(materialId, sessionId);
  if (result.changes > 0) touchSession(db, sessionId);
  return result.changes > 0;
}
