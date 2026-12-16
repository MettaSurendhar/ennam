import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "./migrate.js";

export type EnnamDatabase = Database.Database;

export function openDatabase(dataDir: string, file = "ennam.db"): EnnamDatabase {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(path.join(dataDir, "uploads"), { recursive: true });

  const db = new Database(path.join(dataDir, file));
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const schemaPath = path.resolve(moduleDir, "schema.sql");
  db.exec(fs.readFileSync(schemaPath, "utf8"));
  migrate(db);
  return db;
}
