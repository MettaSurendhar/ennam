import type { EnnamDatabase } from "../index.js";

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
