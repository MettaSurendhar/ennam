import Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase } from "./index.js";
import { migrate } from "./migrate.js";

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) fs.rmSync(directory, { recursive: true, force: true });
});

const columns = (db: Database.Database): string[] =>
  (db.prepare("PRAGMA table_info(sessions)").all() as { name: string }[]).map((c) => c.name);

describe("migrate", () => {
  it("adds sessions.profile_json to a Round 2 database, keeping its rows, and runs again safely", () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-migrate-"));
    directories.push(dataDir);
    const old = new Database(path.join(dataDir, "ennam.db"));
    old.exec("CREATE TABLE sessions (id TEXT PRIMARY KEY, client_id TEXT, title TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'presentation', target_seconds INTEGER, is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))");
    old.prepare("INSERT INTO sessions (id, title) VALUES ('old', 'An old talk')").run();
    old.close();

    const db = openDatabase(dataDir);
    expect(columns(db)).toContain("profile_json");
    expect(db.prepare("SELECT title, profile_json FROM sessions WHERE id = 'old'").get()).toEqual({ title: "An old talk", profile_json: null });
    expect(() => migrate(db)).not.toThrow();
    expect(columns(db).filter((c) => c === "profile_json")).toHaveLength(1);
    db.close();
  });
});
