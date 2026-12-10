import type { EnnamDatabase } from "./index.js";

// Round 3 schema changes, run on every boot after schema.sql. Each is idempotent:
// a column is added only if PRAGMA table_info doesn't list it. Never change an existing CHECK constraint.
type ColumnMigration = { table: string; column: string; definition: string };

const COLUMNS: readonly ColumnMigration[] = [
  { table: "sessions", column: "profile_json", definition: "TEXT" }, // K3: the talk profile (docs/AI.md §3)
];

function hasColumn(db: EnnamDatabase, table: string, column: string): boolean {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return columns.some((c) => c.name === column);
}

export function migrate(db: EnnamDatabase): void {
  for (const { table, column, definition } of COLUMNS) {
    if (!hasColumn(db, table, column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
