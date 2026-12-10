import type { EnnamDatabase } from "../index.js";
import { createId } from "../../lib/ids.js";
import { touchSession } from "./sessions.js";

export type FlowVersionRow = {
  id: string;
  session_id: string;
  version: number;
  flow_json: string;
  created_by: "llm" | "user" | "demo" | "restore";
  label: string | null;
  restored_from: number | null;
  message_id: string | null;
  created_at: string;
};

export function listFlowVersions(db: EnnamDatabase, sessionId: string): FlowVersionRow[] {
  return db.prepare(`
    SELECT * FROM flow_versions
    WHERE session_id = ?
    ORDER BY version ASC
  `).all(sessionId) as FlowVersionRow[];
}

export function getLatestFlow(db: EnnamDatabase, sessionId: string): FlowVersionRow | undefined {
  return db.prepare(`
    SELECT * FROM flow_versions
    WHERE session_id = ?
    ORDER BY version DESC
    LIMIT 1
  `).get(sessionId) as FlowVersionRow | undefined;
}

export function addFlowVersion(
  db: EnnamDatabase,
  sessionId: string,
  flowJson: string,
  createdBy: "llm" | "user" | "demo" | "restore",
  messageId?: string,
  about: { label?: string; restoredFrom?: number } = {},
): FlowVersionRow {
  const latest = listFlowVersions(db, sessionId).at(-1);
  const id = createId();
  db.prepare(`
    INSERT INTO flow_versions (id, session_id, version, flow_json, created_by, message_id, label, restored_from)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, sessionId, (latest?.version ?? 0) + 1, flowJson, createdBy, messageId ?? null, about.label ?? null, about.restoredFrom ?? null);
  touchSession(db, sessionId);
  return db.prepare("SELECT * FROM flow_versions WHERE id = ?").get(id) as FlowVersionRow;
}

/** Brings back an earlier version as a new one, so history only grows (Undo and restore). */
export function restoreFlowVersion(db: EnnamDatabase, sessionId: string, version: number): FlowVersionRow | null {
  const source = listFlowVersions(db, sessionId).find((v) => v.version === version);
  if (!source) return null;
  return addFlowVersion(db, sessionId, source.flow_json, "restore", undefined, { label: `Back to version ${version}`, restoredFrom: version });
}

/**
 * The version Undo brings back: the one before the version on screen. After an Undo, the version on screen is the
 * one that restore brought back, so pressing Undo again keeps going back instead of undoing the Undo.
 */
export function undoTarget(versions: readonly Pick<FlowVersionRow, "version" | "restored_from">[]): number | null {
  const latest = versions.at(-1);
  if (!latest) return null;
  const shown = latest.restored_from ?? latest.version;
  return versions.some((v) => v.version === shown - 1) ? shown - 1 : null;
}
