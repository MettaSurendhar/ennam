import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { EnnamDatabase } from "../db/index.js";
import { createId } from "../lib/ids.js";

const DEMO_SESSION_ID = "demo-wispr-flow";

type DemoSlide = {
  file: string;
  label: string;
  segment_id: string;
};

type DemoData = {
  session_title: string;
  mode: "presentation" | "post";
  target_seconds: number;
  transcript: string;
  flow: unknown;
  slides: DemoSlide[];
};

export function seedDemoSessions(db: EnnamDatabase, dataDir: string): void {
  const seedDir = path.dirname(fileURLToPath(import.meta.url));
  const demoPath = path.join(seedDir, "demo-talk.json");
  const demo = JSON.parse(fs.readFileSync(demoPath, "utf8")) as DemoData;
  const uploadsDir = path.join(dataDir, "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });

  const seed = db.transaction(() => {
    const existing = db.prepare("SELECT id FROM sessions WHERE id = ?").get(DEMO_SESSION_ID) as { id: string } | undefined;
    if (!existing) {
      db.prepare(`
        INSERT INTO sessions (id, client_id, title, mode, target_seconds, is_demo)
        VALUES (?, NULL, ?, ?, ?, 1)
      `).run(DEMO_SESSION_ID, demo.session_title, demo.mode, demo.target_seconds);
    } else {
      db.prepare(`
        UPDATE sessions
        SET title = ?, mode = ?, target_seconds = ?, is_demo = 1, updated_at = datetime('now')
        WHERE id = ?
      `).run(demo.session_title, demo.mode, demo.target_seconds, DEMO_SESSION_ID);
    }

    db.prepare("DELETE FROM sessions WHERE is_demo = 1 AND id <> ?").run(DEMO_SESSION_ID);

    db.prepare("DELETE FROM segment_assets WHERE session_id = ?").run(DEMO_SESSION_ID);
    db.prepare("DELETE FROM assets WHERE session_id = ?").run(DEMO_SESSION_ID);
    db.prepare("DELETE FROM rehearsals WHERE session_id = ?").run(DEMO_SESSION_ID);
    db.prepare("DELETE FROM flow_versions WHERE session_id = ?").run(DEMO_SESSION_ID);
    db.prepare("DELETE FROM messages WHERE session_id = ?").run(DEMO_SESSION_ID);

    const transcriptId = createId();
    db.prepare(`
      INSERT INTO messages (id, session_id, role, kind, content)
      VALUES (?, ?, 'user', 'transcript', ?)
    `).run(transcriptId, DEMO_SESSION_ID, demo.transcript);

    const flowMessageId = createId();
    db.prepare(`
      INSERT INTO messages (id, session_id, role, kind, content)
      VALUES (?, ?, 'assistant', 'flow', 'Talk created')
    `).run(flowMessageId, DEMO_SESSION_ID);

    db.prepare(`
      INSERT INTO flow_versions (id, session_id, version, flow_json, created_by, message_id)
      VALUES (?, ?, 1, ?, 'demo', ?)
    `).run(createId(), DEMO_SESSION_ID, JSON.stringify(demo.flow), flowMessageId);

    demo.slides.forEach((slide, index) => {
      const sourceName = path.basename(slide.file);
      const sourcePath = path.join(seedDir, "demoSlides", sourceName);
      if (!fs.existsSync(sourcePath)) return;

      const assetId = createId();
      const storedName = `demo-wispr-${index + 1}-${sourceName}`;
      fs.copyFileSync(sourcePath, path.join(uploadsDir, storedName));
      db.prepare(`
        INSERT INTO assets (id, session_id, kind, filename, stored_name, mime, width, height, position, label)
        VALUES (?, ?, 'image', ?, ?, 'image/png', 960, 540, ?, ?)
      `).run(assetId, DEMO_SESSION_ID, sourceName, storedName, index, slide.label);
      db.prepare(`
        INSERT INTO segment_assets (session_id, segment_id, asset_id)
        VALUES (?, ?, ?)
      `).run(DEMO_SESSION_ID, slide.segment_id, assetId);
    });
  });

  seed();
}
