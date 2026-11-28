import type { EnnamDatabase } from "../index.js";
import { createId } from "../../lib/ids.js";
import { touchSession } from "./sessions.js";

export type AssetRow = {
  id: string;
  session_id: string;
  kind: "image" | "pdf_page" | "pptx_image";
  filename: string;
  stored_name: string;
  mime: string;
  width: number | null;
  height: number | null;
  position: number;
  label: string | null;
  created_at: string;
};

export type SegmentAssetRow = {
  session_id: string;
  segment_id: string;
  asset_id: string;
};

export function listAssets(db: EnnamDatabase, sessionId: string): AssetRow[] {
  return db.prepare(`
    SELECT * FROM assets
    WHERE session_id = ?
    ORDER BY position ASC, created_at ASC
  `).all(sessionId) as AssetRow[];
}

export function listSegmentAssets(db: EnnamDatabase, sessionId: string): SegmentAssetRow[] {
  return db.prepare(`
    SELECT * FROM segment_assets
    WHERE session_id = ?
  `).all(sessionId) as SegmentAssetRow[];
}

export function addAsset(
  db: EnnamDatabase,
  sessionId: string,
  input: {
    kind: "image" | "pdf_page" | "pptx_image";
    filename: string;
    storedName: string;
    mime: string;
    width?: number;
    height?: number;
  },
): AssetRow {
  const id = createId();
  const position = (db.prepare("SELECT COUNT(*) AS count FROM assets WHERE session_id = ?").get(sessionId) as { count: number }).count;
  db.prepare(`
    INSERT INTO assets (id, session_id, kind, filename, stored_name, mime, width, height, position)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, sessionId, input.kind, input.filename, input.storedName, input.mime, input.width ?? null, input.height ?? null, position);
  touchSession(db, sessionId);
  return db.prepare("SELECT * FROM assets WHERE id = ?").get(id) as AssetRow;
}

export function reorderAssets(
  db: EnnamDatabase,
  sessionId: string,
  rows: { id: string; position: number; label: string | null }[],
): void {
  const update = db.prepare(`
    UPDATE assets
    SET position = ?, label = ?
    WHERE id = ? AND session_id = ?
  `);
  const transaction = db.transaction(() => {
    for (const row of rows) update.run(row.position, row.label, row.id, sessionId);
  });
  transaction();
  touchSession(db, sessionId);
}

export function deleteAsset(db: EnnamDatabase, assetId: string, sessionId: string): AssetRow | undefined {
  const asset = db.prepare("SELECT * FROM assets WHERE id = ? AND session_id = ?").get(assetId, sessionId) as AssetRow | undefined;
  if (!asset) return undefined;
  db.prepare("DELETE FROM assets WHERE id = ?").run(assetId);
  touchSession(db, sessionId);
  return asset;
}

export function assignAsset(db: EnnamDatabase, sessionId: string, segmentId: string, assetId: string | null): void {
  db.prepare("DELETE FROM segment_assets WHERE session_id = ? AND segment_id = ?").run(sessionId, segmentId);
  if (assetId) {
    db.prepare(`
      INSERT INTO segment_assets (session_id, segment_id, asset_id)
      VALUES (?, ?, ?)
    `).run(sessionId, segmentId, assetId);
  }
  touchSession(db, sessionId);
}
