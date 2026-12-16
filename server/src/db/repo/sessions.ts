import type { EnnamDatabase } from "../index.js";
import { createId } from "../../lib/ids.js";
import fs from "node:fs";
import path from "node:path";

export type SessionRow = {
  id: string;
  client_id: string | null;
  title: string;
  mode: "presentation" | "post";
  target_seconds: number | null;
  is_demo: number;
  profile_json: string | null;
  understanding_json?: string | null;
  /** 1 once the speaker named the talk (created with a title, or renamed): Ennam keeps that title. */
  title_by_user?: number;
  /** 1 for "Watch the demo"'s talk: its AI answers are replayed (server/src/demo/demoPlay.ts). */
  demo_play?: number;
  created_at: string;
  updated_at: string;
};

export function listSessions(db: EnnamDatabase, clientId: string): SessionRow[] {
  return db.prepare(`
    SELECT * FROM sessions
    WHERE (is_demo = 1 OR client_id = ?) AND demo_play = 0
    ORDER BY updated_at DESC
  `).all(clientId) as SessionRow[];
}

export function getSession(db: EnnamDatabase, id: string, clientId: string): SessionRow | undefined {
  return db.prepare(`
    SELECT * FROM sessions
    WHERE id = ? AND (is_demo = 1 OR client_id = ?)
  `).get(id, clientId) as SessionRow | undefined;
}

export function createSession(
  db: EnnamDatabase,
  clientId: string,
  input: { title?: string; mode?: "presentation" | "post"; target_seconds?: number },
): SessionRow {
  const id = createId();
  db.prepare(`
    INSERT INTO sessions (id, client_id, title, mode, target_seconds)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, clientId, input.title ?? "Untitled talk", input.mode ?? "presentation", input.target_seconds ?? null);
  return getSession(db, id, clientId)!;
}

/** "Watch the demo": a fresh talk each time, replacing this browser's last one. */
export function createDemoPlay(db: EnnamDatabase, clientId: string): SessionRow {
  return db.transaction(() => {
    db.prepare("DELETE FROM sessions WHERE client_id = ? AND demo_play = 1").run(clientId);
    const id = createId();
    db.prepare("INSERT INTO sessions (id, client_id, title, mode, demo_play) VALUES (?, ?, 'Untitled talk', 'presentation', 1)").run(id, clientId);
    return getSession(db, id, clientId)!;
  })();
}

export function updateSession(
  db: EnnamDatabase,
  id: string,
  clientId: string,
  input: { title?: string; target_seconds?: number | null },
): SessionRow | undefined {
  const session = getSession(db, id, clientId);
  if (!session) return undefined;
  if (session.is_demo === 1) return session;

  if (input.title !== undefined) {
    db.prepare(`
      UPDATE sessions
      SET title = ?, updated_at = datetime('now')
      WHERE id = ? AND client_id = ?
    `).run(input.title, id, clientId);
  }
  if (input.target_seconds !== undefined) {
    db.prepare(`
      UPDATE sessions
      SET target_seconds = ?, updated_at = datetime('now')
      WHERE id = ? AND client_id = ?
    `).run(input.target_seconds, id, clientId);
  }
  return getSession(db, id, clientId);
}

export function deleteSession(db: EnnamDatabase, id: string, clientId: string): boolean {
  const session = getSession(db, id, clientId);
  if (!session || session.is_demo === 1) return false;
  db.transaction(() => {
    db.prepare("DELETE FROM sessions WHERE id = ? AND client_id = ?").run(id, clientId);
    db.prepare("INSERT OR IGNORE INTO deleted_talks (id) VALUES (?)").run(id);
  })();
  return true;
}

export function duplicateSession(db: EnnamDatabase, id: string, clientId: string, dataDir?: string): SessionRow | undefined {
  const source = getSession(db, id, clientId);
  if (!source) return undefined;

  const duplicate = db.transaction(() => {
    const newId = createId();
    db.prepare(`
      INSERT INTO sessions (id, client_id, title, mode, target_seconds, profile_json, understanding_json, title_by_user)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(newId, clientId, `${source.title} (copy)`, source.mode, source.target_seconds, source.profile_json, source.understanding_json ?? null, source.title_by_user ?? 0);

    const latest = db.prepare(`
      SELECT * FROM flow_versions
      WHERE session_id = ?
      ORDER BY version DESC
      LIMIT 1
    `).get(source.id) as { id: string; version: number; flow_json: string } | undefined;

    if (latest) {
      db.prepare(`
        INSERT INTO flow_versions (id, session_id, version, flow_json, created_by)
        VALUES (?, ?, 1, ?, 'user')
      `).run(createId(), newId, latest.flow_json);
    }

    for (const message of db.prepare("SELECT * FROM messages WHERE session_id = ? ORDER BY created_at").all(source.id) as Array<{ role: "user" | "assistant" | "system"; kind: "transcript" | "instruction" | "flow" | "rehearsal" | "error" | "note"; content: string; meta_json: string | null }>) {
      db.prepare(`
        INSERT INTO messages (id, session_id, role, kind, content, meta_json)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(createId(), newId, message.role, message.kind, message.content, message.meta_json);
    }

    const assetIdMap = new Map<string, string>();
    for (const asset of db.prepare("SELECT * FROM assets WHERE session_id = ? ORDER BY position").all(source.id) as Array<{ id: string; kind: "image" | "pdf_page" | "pptx_image"; filename: string; stored_name: string; mime: string; width: number | null; height: number | null; position: number; label: string | null }>) {
      const copiedAssetId = createId();
      assetIdMap.set(asset.id, copiedAssetId);
      const uploadsDir = path.join(dataDir ? path.resolve(dataDir) : (process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve("data")), "uploads");
      const extension = path.extname(asset.filename).toLowerCase();
      const copiedStoredName = `${createId()}${extension}`;
      const sourcePath = path.join(uploadsDir, asset.stored_name);
      const targetPath = path.join(uploadsDir, copiedStoredName);
      if (fs.existsSync(sourcePath)) {
        fs.copyFileSync(sourcePath, targetPath);
      }
      db.prepare(`
        INSERT INTO assets (id, session_id, kind, filename, stored_name, mime, width, height, position, label)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(copiedAssetId, newId, asset.kind, asset.filename, copiedStoredName, asset.mime, asset.width, asset.height, asset.position, asset.label);
    }

    for (const assignment of db.prepare("SELECT * FROM segment_assets WHERE session_id = ?").all(source.id) as Array<{ segment_id: string; asset_id: string }>) {
      const copiedAssetId = assetIdMap.get(assignment.asset_id);
      if (copiedAssetId) {
        db.prepare(`
          INSERT INTO segment_assets (session_id, segment_id, asset_id)
          VALUES (?, ?, ?)
        `).run(newId, assignment.segment_id, copiedAssetId);
      }
    }

    for (const material of db.prepare("SELECT name, kind, text, words, created_at FROM materials WHERE session_id = ? ORDER BY created_at, rowid").all(source.id) as Array<{ name: string; kind: string; text: string; words: number; created_at: string }>) {
      db.prepare(`
        INSERT INTO materials (id, session_id, name, kind, text, words, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(createId(), newId, material.name, material.kind, material.text, material.words, material.created_at);
    }

    for (const rehearsal of db.prepare("SELECT * FROM rehearsals WHERE session_id = ?").all(source.id) as Array<{ wpm: number; duration_ms: number; target_ms: number | null; per_segment_json: string; metrics_json: string | null; report_json: string | null; created_at: string }>) {
      db.prepare(`
        INSERT INTO rehearsals (id, session_id, wpm, duration_ms, target_ms, per_segment_json, metrics_json, report_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(createId(), newId, rehearsal.wpm, rehearsal.duration_ms, rehearsal.target_ms, rehearsal.per_segment_json, rehearsal.metrics_json, rehearsal.report_json, rehearsal.created_at);
    }

    return getSession(db, newId, clientId)!;
  });

  return duplicate();
}

/** Saves the talk profile (docs/AI.md §3) and the target it sets. */
export function setSessionProfile(db: EnnamDatabase, id: string, profile: { target_seconds: number }): void {
  db.prepare(`
    UPDATE sessions
    SET profile_json = ?, target_seconds = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(JSON.stringify(profile), profile.target_seconds, id);
}

export function touchSession(db: EnnamDatabase, sessionId: string): void {
  db.prepare("UPDATE sessions SET updated_at = datetime('now') WHERE id = ?").run(sessionId);
}

/** The speaker named the talk: from now on Ennam keeps this title (docs/AI.md §6.3). */
export function markTitleByUser(db: EnnamDatabase, id: string): void {
  db.prepare("UPDATE sessions SET title_by_user = 1 WHERE id = ?").run(id);
}
