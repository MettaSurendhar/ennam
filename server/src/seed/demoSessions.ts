import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { EnnamDatabase } from "../db/index.js";
import { readingSha, storedUnderstandingSchema } from "../db/repo/understanding.js";
import { createId } from "../lib/ids.js";

type DemoEntry = { id: string; file: string };

// Seeded on every boot. Demo sessions not in this list are deleted. Earlier entries are
// seeded as more recently updated, so the session list keeps this order.
export const DEMO_SESSIONS: readonly DemoEntry[] = [
  { id: "demo-wispr-flow", file: "demo-talk.json" },
  { id: "demo-student-review", file: "student-talk.json" },
];

type DemoSlide = {
  file: string;
  label: string;
  segment_id: string;
};

type DemoData = {
  session_title: string;
  mode: "presentation" | "post";
  target_seconds: number;
  language?: "ta" | "en";
  transcript: string;
  profile?: unknown;
  /** What Ennam understood from this brief (K2), so a sample shows that step with no key. Written from the brief only. */
  understanding?: unknown;
  flow: unknown;
  slides: DemoSlide[];
  /** Runs scored by the reference engine, so the trend tells a story before anyone rehearses (REHEARSAL.md §9). */
  sample_runs?: { days_ago: number; metrics: { wpm: number | null; duration_ms: number } & Record<string, unknown> }[];
};

export function seedDemoSessions(db: EnnamDatabase, dataDir: string): void {
  const seedDir = path.dirname(fileURLToPath(import.meta.url));
  const uploadsDir = path.join(dataDir, "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });
  const demos = DEMO_SESSIONS.map((entry) => ({
    id: entry.id,
    data: JSON.parse(fs.readFileSync(path.join(seedDir, entry.file), "utf8")) as DemoData,
  }));

  const seed = db.transaction(() => {
    const ids = demos.map((demo) => demo.id);
    db.prepare(`DELETE FROM sessions WHERE is_demo = 1 AND id NOT IN (${ids.map(() => "?").join(", ")})`).run(...ids);
    demos.forEach((demo, index) => seedDemo(db, demo.id, demo.data, index, seedDir, uploadsDir));
  });

  seed();
}

function seedDemo(db: EnnamDatabase, id: string, demo: DemoData, index: number, seedDir: string, uploadsDir: string): void {
  const updatedAt = `-${index} seconds`;
  const profileJson = demo.profile === undefined ? null : JSON.stringify(demo.profile);
  const existing = db.prepare("SELECT id FROM sessions WHERE id = ?").get(id) as { id: string } | undefined;
  if (!existing) {
    db.prepare(`
      INSERT INTO sessions (id, client_id, title, mode, target_seconds, profile_json, is_demo, updated_at)
      VALUES (?, NULL, ?, ?, ?, ?, 1, datetime('now', ?))
    `).run(id, demo.session_title, demo.mode, demo.target_seconds, profileJson, updatedAt);
  } else {
    db.prepare(`
      UPDATE sessions
      SET title = ?, mode = ?, target_seconds = ?, profile_json = ?, is_demo = 1, updated_at = datetime('now', ?)
      WHERE id = ?
    `).run(demo.session_title, demo.mode, demo.target_seconds, profileJson, updatedAt, id);
  }

  // The sample's reading belongs to its brief and no files; updated_at stays, so the demos keep their order.
  const understanding = demo.understanding === undefined ? null
    : storedUnderstandingSchema.parse({ ...(demo.understanding as object), brief_sha: readingSha(demo.transcript, []) });
  db.prepare("UPDATE sessions SET understanding_json = ? WHERE id = ?").run(understanding ? JSON.stringify(understanding) : null, id);
  db.prepare("DELETE FROM segment_assets WHERE session_id = ?").run(id);
  db.prepare("DELETE FROM assets WHERE session_id = ?").run(id);
  db.prepare("DELETE FROM rehearsals WHERE session_id = ?").run(id);
  db.prepare("DELETE FROM flow_versions WHERE session_id = ?").run(id);
  db.prepare("DELETE FROM messages WHERE session_id = ?").run(id);

  db.prepare(`
    INSERT INTO messages (id, session_id, role, kind, content, meta_json)
    VALUES (?, ?, 'user', 'transcript', ?, ?)
  `).run(createId(), id, demo.transcript, JSON.stringify({ language: demo.language ?? "en" }));

  const flowMessageId = createId();
  db.prepare(`
    INSERT INTO messages (id, session_id, role, kind, content)
    VALUES (?, ?, 'assistant', 'flow', 'Talk created')
  `).run(flowMessageId, id);

  const versionId = createId();
  db.prepare(`
    INSERT INTO flow_versions (id, session_id, version, flow_json, created_by, message_id)
    VALUES (?, ?, 1, ?, 'demo', ?)
  `).run(versionId, id, JSON.stringify(demo.flow), flowMessageId);

  for (const run of demo.sample_runs ?? []) {
    db.prepare(`
      INSERT INTO rehearsals (id, session_id, version_id, wpm, duration_ms, target_ms, per_segment_json, metrics_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, '[]', ?, datetime('now', ?))
    `).run(createId(), id, versionId, run.metrics.wpm ?? 0, run.metrics.duration_ms, demo.target_seconds * 1000, JSON.stringify(run.metrics), `-${run.days_ago} days`);
  }

  demo.slides.forEach((slide, position) => {
    const sourceName = path.basename(slide.file);
    const sourcePath = path.join(seedDir, "demoSlides", sourceName);
    if (!fs.existsSync(sourcePath)) return;

    const assetId = createId();
    const storedName = `${id}-${position + 1}-${sourceName}`;
    fs.copyFileSync(sourcePath, path.join(uploadsDir, storedName));
    db.prepare(`
      INSERT INTO assets (id, session_id, kind, filename, stored_name, mime, width, height, position, label)
      VALUES (?, ?, 'image', ?, ?, 'image/png', 960, 540, ?, ?)
    `).run(assetId, id, sourceName, storedName, position, slide.label);
    db.prepare(`
      INSERT INTO segment_assets (session_id, segment_id, asset_id)
      VALUES (?, ?, ?)
    `).run(id, slide.segment_id, assetId);
  });
}
