import type { EnnamDatabase } from "./index.js";

// Round 3 schema changes, run on every boot after schema.sql. Each is idempotent:
// a column is added only if PRAGMA table_info doesn't list it. Never change an existing CHECK constraint.
type ColumnMigration = { table: string; column: string; definition: string };

const COLUMNS: readonly ColumnMigration[] = [
  { table: "sessions", column: "profile_json", definition: "TEXT" }, // K3: the talk profile (docs/AI.md §3)
  { table: "rehearsals", column: "metrics_json", definition: "TEXT" }, // K5: a run's numbers and script text (REHEARSAL.md §9)
  { table: "rehearsals", column: "report_json", definition: "TEXT" }, // the run's full report, minus anything heard (REHEARSAL.md §9.1)
  { table: "flow_versions", column: "label", definition: "TEXT" }, // K6: what changed, for the Changes list
  { table: "flow_versions", column: "restored_from", definition: "INTEGER" }, // K6: the version a restore brought back, for Undo
  { table: "sessions", column: "understanding_json", definition: "TEXT" }, // K2: what Ennam understood from the brief, and the answers
  { table: "sessions", column: "title_by_user", definition: "INTEGER NOT NULL DEFAULT 0" }, // 1 once the speaker names the talk: Ennam never renames it then
  { table: "sessions", column: "demo_play", definition: "INTEGER NOT NULL DEFAULT 0" }, // 1 for "Watch the demo"'s copy: replayed AI answers, hidden from the list
];

function hasColumn(db: EnnamDatabase, table: string, column: string): boolean {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return columns.some((c) => c.name === column);
}

// materials (K1): what the speaker gave Ennam to read. Only text is kept (never the file), for that browser's talk.
// meta: the hosted copy's switch (hosted/mirror.ts).
// deleted_talks: so a copy in a browser, or an older server, can't bring a deleted talk back.
// visits, not_counted: the usage log (repo/visits.ts).
// daily_use: each browser's free AI uses today (lib/dailyLimits.ts).
const TABLES = `
CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('pdf','pptx','docx','md','txt','image')),
  text TEXT NOT NULL,
  words INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_materials_session ON materials(session_id, created_at);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS daily_use (
  client_id TEXT NOT NULL,
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (client_id, day, kind)
);
CREATE TABLE IF NOT EXISTS deleted_talks (
  id TEXT PRIMARY KEY,
  deleted_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS visits (
  id TEXT PRIMARY KEY,
  visitor TEXT NOT NULL,
  started_at TEXT NOT NULL,
  last_at TEXT NOT NULL,
  active_secs INTEGER NOT NULL DEFAULT 0,
  timezone TEXT,
  device TEXT,
  drafts INTEGER NOT NULL DEFAULT 0,
  changes INTEGER NOT NULL DEFAULT 0,
  scripts INTEGER NOT NULL DEFAULT 0,
  rehearsals INTEGER NOT NULL DEFAULT 0,
  practised_secs INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_visits_visitor ON visits(visitor, last_at);
CREATE TABLE IF NOT EXISTS not_counted (
  visitor TEXT PRIMARY KEY
);
`;

export function migrate(db: EnnamDatabase): void {
  for (const { table, column, definition } of COLUMNS) {
    if (!hasColumn(db, table, column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
  db.exec(TABLES);
}
