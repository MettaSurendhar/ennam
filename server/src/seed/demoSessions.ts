import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { EnnamDatabase } from "../db/index.js";
import { readingSha, storedUnderstandingSchema } from "../db/repo/understanding.js";
import { createId } from "../lib/ids.js";

type DemoEntry = { id: string; file: string };

// Seeded on every boot. Demo sessions not in this list are deleted, with any files they had.
// The sample is the talk "Watch the demo" builds: its brief, reading, final talk and run were
// exported from a real play of the demo (no key), so the sample and the demo tell one story.
export const DEMO_SESSIONS: readonly DemoEntry[] = [
  { id: "demo-ennam-pitch", file: "ennam-talk.json" },
];

type DemoData = {
  session_title: string;
  mode: "presentation" | "post";
  target_seconds: number;
  language?: "ta" | "en";
  transcript: string;
  profile?: unknown;
  /** What Ennam understood from this brief (K2), so a sample shows that step with no key. */
  understanding?: unknown;
  flow: unknown;
  /** Runs, so the report and the trend show before anyone rehearses (REHEARSAL.md §9). `report` is the saved report (§9.1). */
  sample_runs?: { days_ago: number; metrics: { wpm: number | null; duration_ms: number } & Record<string, unknown>; target_ms?: number; report?: unknown }[];
};

export function seedDemoSessions(db: EnnamDatabase, dataDir: string): void {
  const seedDir = path.dirname(fileURLToPath(import.meta.url));
  const demos = DEMO_SESSIONS.map((entry) => ({
    id: entry.id,
    data: JSON.parse(fs.readFileSync(path.join(seedDir, entry.file), "utf8")) as DemoData,
  }));

  const ids = demos.map((demo) => demo.id);
  const keep = `id NOT IN (${ids.map(() => "?").join(", ")})`;
  const gone = (db.prepare(`SELECT id FROM sessions WHERE is_demo = 1 AND ${keep}`).all(...ids) as { id: string }[]).map((row) => row.id);
  db.transaction(() => {
    db.prepare(`DELETE FROM sessions WHERE is_demo = 1 AND ${keep}`).run(...ids);
    demos.forEach((demo, index) => seedDemo(db, demo.id, demo.data, index));
  })();
  removeUploads(path.join(dataDir, "uploads"), gone);
}

/** A removed demo's slides were stored as "<demo id>-<n>-<name>". */
function removeUploads(uploadsDir: string, demoIds: string[]): void {
  if (!demoIds.length || !fs.existsSync(uploadsDir)) return;
  for (const name of fs.readdirSync(uploadsDir)) {
    if (demoIds.some((id) => name.startsWith(`${id}-`))) fs.rmSync(path.join(uploadsDir, name), { force: true });
  }
}

function seedDemo(db: EnnamDatabase, id: string, demo: DemoData, index: number): void {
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
      INSERT INTO rehearsals (id, session_id, version_id, wpm, duration_ms, target_ms, per_segment_json, metrics_json, report_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, '[]', ?, ?, datetime('now', ?))
    `).run(
      createId(), id, versionId, run.metrics.wpm ?? 0, run.metrics.duration_ms, run.target_ms ?? demo.target_seconds * 1000,
      JSON.stringify(run.metrics), run.report === undefined ? null : JSON.stringify(run.report), `-${run.days_ago} days`,
    );
  }
}
