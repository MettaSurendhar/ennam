import type { EnnamDatabase } from "../index.js";
import { createId } from "../../lib/ids.js";
import { touchSession } from "./sessions.js";

export type MessageRow = {
  id: string;
  session_id: string;
  role: "user" | "assistant" | "system";
  kind: "transcript" | "instruction" | "flow" | "rehearsal" | "error" | "note";
  content: string;
  meta_json: string | null;
  created_at: string;
};

export function listMessages(db: EnnamDatabase, sessionId: string): MessageRow[] {
  return db.prepare(`
    SELECT * FROM messages
    WHERE session_id = ?
    ORDER BY created_at ASC
  `).all(sessionId) as MessageRow[];
}

export function addMessage(
  db: EnnamDatabase,
  sessionId: string,
  input: {
    role: "user" | "assistant" | "system";
    kind: "transcript" | "instruction" | "flow" | "rehearsal" | "error" | "note";
    content: string;
    meta?: unknown;
  },
): MessageRow {
  const id = createId();
  const metaJson = input.meta === undefined ? null : JSON.stringify(input.meta);
  if (input.kind === "transcript") {
    db.prepare("DELETE FROM messages WHERE session_id = ? AND kind = 'transcript'").run(sessionId);
  }
  db.prepare(`
    INSERT INTO messages (id, session_id, role, kind, content, meta_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, sessionId, input.role, input.kind, input.content, metaJson);
  touchSession(db, sessionId);
  return db.prepare("SELECT * FROM messages WHERE id = ?").get(id) as MessageRow;
}
