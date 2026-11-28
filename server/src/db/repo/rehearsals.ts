import type { EnnamDatabase } from "../index.js";
import { createId } from "../../lib/ids.js";
import { touchSession } from "./sessions.js";

export type RehearsalRow = {
  id: string;
  session_id: string;
  version_id: string | null;
  wpm: number;
  duration_ms: number;
  target_ms: number | null;
  per_segment_json: string;
  created_at: string;
};

export function listRehearsals(db: EnnamDatabase, sessionId: string): RehearsalRow[] {
  return db.prepare(`
    SELECT * FROM rehearsals
    WHERE session_id = ?
    ORDER BY created_at DESC
  `).all(sessionId) as RehearsalRow[];
}

export function addRehearsal(
  db: EnnamDatabase,
  sessionId: string,
  input: {
    version_id: string;
    wpm: number;
    duration_ms: number;
    target_ms: number | null;
    per_segment: { segment_id: string; ms: number }[];
  },
): RehearsalRow {
  const id = createId();
  db.prepare(`
    INSERT INTO rehearsals (id, session_id, version_id, wpm, duration_ms, target_ms, per_segment_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, sessionId, input.version_id, input.wpm, input.duration_ms, input.target_ms, JSON.stringify(input.per_segment));
  touchSession(db, sessionId);
  return db.prepare("SELECT * FROM rehearsals WHERE id = ?").get(id) as RehearsalRow;
}
