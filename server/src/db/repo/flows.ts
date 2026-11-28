import type { EnnamDatabase } from "../index.js";
import { createId } from "../../lib/ids.js";
import { touchSession } from "./sessions.js";

export type FlowVersionRow = {
  id: string;
  session_id: string;
  version: number;
  flow_json: string;
  created_by: "llm" | "user" | "demo" | "restore";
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
): FlowVersionRow {
  const latest = listFlowVersions(db, sessionId).at(-1);
  const id = createId();
  db.prepare(`
    INSERT INTO flow_versions (id, session_id, version, flow_json, created_by, message_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, sessionId, (latest?.version ?? 0) + 1, flowJson, createdBy, messageId ?? null);
  touchSession(db, sessionId);
  return db.prepare("SELECT * FROM flow_versions WHERE id = ?").get(id) as FlowVersionRow;
}
