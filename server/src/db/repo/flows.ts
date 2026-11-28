import type { EnnamDatabase } from "../index.js";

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
