import type { EnnamDatabase } from "../index.js";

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
