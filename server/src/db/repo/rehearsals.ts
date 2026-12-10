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
  metrics_json: string | null;
  report_json: string | null;
  created_at: string;
};

/** A run as the API returns it: the row, with its metrics parsed (REHEARSAL.md §9). */
export type RehearsalOut = Omit<RehearsalRow, "metrics_json" | "report_json"> & { metrics: unknown | null; has_report: boolean };

export function rehearsalOut(row: RehearsalRow): RehearsalOut {
  const { metrics_json, report_json, ...rest } = row;
  let metrics: unknown | null = null;
  try { metrics = metrics_json ? JSON.parse(metrics_json) : null; } catch { metrics = null; }
  return { ...rest, metrics, has_report: Boolean(report_json) };
}

/** A run's saved report, parsed, or null. */
export function getRehearsalReport(db: EnnamDatabase, sessionId: string, id: string): unknown | null {
  const row = db.prepare("SELECT report_json FROM rehearsals WHERE id = ? AND session_id = ?").get(id, sessionId) as { report_json: string | null } | undefined;
  if (!row?.report_json) return null;
  try { return JSON.parse(row.report_json); } catch { return null; }
}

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
    /** Numbers and script text only: the route validates it (REHEARSAL.md §9). */
    metrics?: { score: number; mode: string } & Record<string, unknown>;
    /** The full report, minus anything heard: the route validates it (REHEARSAL.md §9.1). */
    report?: unknown;
  },
): RehearsalRow {
  const id = createId();
  db.prepare(`
    INSERT INTO rehearsals (id, session_id, version_id, wpm, duration_ms, target_ms, per_segment_json, metrics_json, report_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, sessionId, input.version_id, input.wpm, input.duration_ms, input.target_ms, JSON.stringify(input.per_segment),
    input.metrics ? JSON.stringify(input.metrics) : null, input.report === undefined ? null : JSON.stringify(input.report));
  db.prepare(`
    INSERT INTO messages (id, session_id, role, kind, content, meta_json)
    VALUES (?, ?, 'system', 'rehearsal', ?, ?)
  `).run(createId(), sessionId, `Rehearsed ${Math.round(input.duration_ms / 1000)} seconds`, JSON.stringify({
    rehearsal_id: id,
    wpm: input.wpm,
    duration_ms: input.duration_ms,
    target_ms: input.target_ms,
    ...(input.metrics ? { score: input.metrics.score, mode: input.metrics.mode } : {}),
  }));
  touchSession(db, sessionId);
  return db.prepare("SELECT * FROM rehearsals WHERE id = ?").get(id) as RehearsalRow;
}
