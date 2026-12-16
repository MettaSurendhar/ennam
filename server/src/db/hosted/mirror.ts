import type { EnnamDatabase } from "../index.js";
import type { HostedDatabase, Row, Statement, Value } from "./turso.js";

// The local SQLite file stays the database Ennam works with: fast, and the same with or without a hosted one.
// With a hosted database set, triggers note each changed row, and the rows are copied there about a second later.
// A server that starts with an empty disk (a free host, after it sleeps) loads everything back first.
// Samples, the demo's talk and slide pictures aren't copied.

/** `merge`: when both sides have the row, whether the incoming one replaces ours. Without it, ours stays. */
type Table = { name: string; key: readonly string[]; merge?: string };
const TABLES: readonly Table[] = [
  { name: "deleted_talks", key: ["id"] },
  { name: "sessions", key: ["id"], merge: "excluded.updated_at > sessions.updated_at" },
  { name: "messages", key: ["id"] },
  { name: "flow_versions", key: ["id"] },
  { name: "materials", key: ["id"] },
  { name: "rehearsals", key: ["id"] },
  { name: "daily_use", key: ["client_id", "day", "kind"], merge: "excluded.used > daily_use.used" },
  { name: "not_counted", key: ["visitor"] },
  { name: "visits", key: ["id"], merge: "excluded.last_at > visits.last_at" },
];
const OF_A_TALK = ["messages", "flow_versions", "materials", "rehearsals"];
const ALL_OF_A_TALK = [...OF_A_TALK, "segment_assets", "assets"];

const COPY_EVERY_MS = 700;
const MAX_WAIT_MS = 60_000;
const MAX_STATEMENTS = 40;
const MAX_CHARS = 1_000_000;
/** Runs carry their reports, so they come a few at a time. */
const pageOf = (table: string): number => (table === "rehearsals" ? 20 : 200);
/** A new server can start while the old one still answers (a deploy): look again for what it saved meanwhile. */
const LOOK_AGAIN_MS = [60_000, 180_000, 600_000];

const columnsOf = (db: EnnamDatabase, table: string): { name: string; type: string }[] =>
  db.prepare(`PRAGMA table_info(${table})`).all() as { name: string; type: string }[];

function installTriggers(db: EnnamDatabase): void {
  db.exec("CREATE TABLE IF NOT EXISTS mirror_out (seq INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT NOT NULL, key TEXT NOT NULL)");
  for (const { name, key } of TABLES) {
    const note = (row: string): string =>
      `BEGIN INSERT INTO mirror_out (tbl, key) VALUES ('${name}', json_array(${key.map((k) => `${row}.${k}`).join(", ")})); END`;
    const on = "(SELECT 1 FROM meta WHERE key = 'mirror_off') IS NULL";
    const real = name === "sessions" ? " AND NEW.is_demo = 0 AND NEW.demo_play = 0"
      : OF_A_TALK.includes(name) ? " AND (SELECT is_demo + demo_play FROM sessions WHERE id = NEW.session_id) = 0" : "";
    db.exec(`
      DROP TRIGGER IF EXISTS mirror_${name}_i;
      DROP TRIGGER IF EXISTS mirror_${name}_u;
      DROP TRIGGER IF EXISTS mirror_${name}_d;
      CREATE TRIGGER mirror_${name}_i AFTER INSERT ON ${name} WHEN ${on}${real} ${note("NEW")};
      CREATE TRIGGER mirror_${name}_u AFTER UPDATE ON ${name} WHEN ${on}${real} ${note("NEW")};
      CREATE TRIGGER mirror_${name}_d AFTER DELETE ON ${name} WHEN ${on} ${note("OLD")};
    `);
  }
}

/** Runs `work` in one go, with nothing noted for copying and no foreign keys (rows arrive table by table). */
function quietly(db: EnnamDatabase, work: () => void): void {
  db.pragma("foreign_keys = OFF");
  try {
    db.transaction(() => {
      db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('mirror_off', '1')").run();
      work();
      db.prepare("DELETE FROM meta WHERE key = 'mirror_off'").run();
    })();
  } finally {
    db.pragma("foreign_keys = ON");
  }
}

export type MirrorState = { hosted: true; saved: boolean; waiting: number };
export type Mirror = {
  /** Brings in everything the hosted database holds. */
  load: () => Promise<void>;
  /** Copies what's waiting. */
  copy: () => Promise<void>;
  start: () => void;
  /** Copies the last changes before the server stops. */
  stop: () => Promise<void>;
  state: () => MirrorState;
};

export function createMirror(db: EnnamDatabase, hosted: HostedDatabase, log: (message: string) => void = console.log): Mirror {
  installTriggers(db);
  let ready = false;
  let failures = 0;
  let running = false;
  let timer: NodeJS.Timeout | null = null;
  let copying: Promise<void> | null = null;
  const later: NodeJS.Timeout[] = [];
  const waiting = (): number => (db.prepare("SELECT COUNT(*) AS n FROM mirror_out").get() as { n: number }).n;

  /** The hosted tables follow ours. No foreign keys or checks there: ours were applied before a row was copied. */
  const prepare = async (): Promise<void> => {
    if (ready) return;
    await hosted.run(TABLES.map(({ name, key }) => ({
      sql: `CREATE TABLE IF NOT EXISTS ${name} (${columnsOf(db, name).map((c) => `${c.name} ${c.type}`).join(", ")}, PRIMARY KEY (${key.join(", ")}))`,
    })));
    const there = await hosted.run(TABLES.map(({ name }) => ({ sql: `SELECT name FROM pragma_table_info('${name}')` })));
    await hosted.run(TABLES.flatMap(({ name }, i) => {
      const has = new Set(there[i]!.map((r) => r.name));
      return columnsOf(db, name).filter((c) => !has.has(c.name)).map((c) => ({ sql: `ALTER TABLE ${name} ADD COLUMN ${c.name} ${c.type}` }));
    }));
    ready = true;
  };

  /** The row as it is now, whole, or its removal: sending one twice after a failure changes nothing. */
  const statementFor = ({ name, key }: Table, values: readonly Value[]): Statement => {
    const where = key.map((k) => `${k} = ?`).join(" AND ");
    const row = db.prepare(`SELECT * FROM ${name} WHERE ${where}`).get(...values) as Row | undefined;
    if (!row) return { sql: `DELETE FROM ${name} WHERE ${where}`, args: values };
    const columns = Object.keys(row);
    const rest = columns.filter((c) => !key.includes(c));
    const update = rest.length ? `UPDATE SET ${rest.map((c) => `${c} = excluded.${c}`).join(", ")}` : "NOTHING";
    return {
      sql: `INSERT INTO ${name} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")}) ON CONFLICT (${key.join(", ")}) DO ${update}`,
      args: columns.map((c) => row[c] ?? null),
    };
  };

  const copyAll = async (): Promise<void> => {
    await prepare();
    const done = db.prepare("DELETE FROM mirror_out WHERE tbl = ? AND key = ? AND seq <= ?");
    for (;;) {
      const noted = db.prepare("SELECT MAX(seq) AS seq, MIN(seq) AS first, tbl, key FROM mirror_out GROUP BY tbl, key ORDER BY first LIMIT ?")
        .all(MAX_STATEMENTS) as { seq: number; tbl: string; key: string }[];
      if (!noted.length) return;
      const batch: Statement[] = [];
      let chars = 0;
      for (const note of noted) {
        const statement = statementFor(TABLES.find((t) => t.name === note.tbl)!, JSON.parse(note.key) as Value[]);
        chars += (statement.args ?? []).reduce<number>((n, a) => n + String(a ?? "").length, 0);
        if (batch.length && chars > MAX_CHARS) break;
        batch.push(statement);
      }
      await hosted.run(batch);
      db.transaction(() => { for (const { tbl, key, seq } of noted.slice(0, batch.length)) done.run(tbl, key, seq); })();
    }
  };

  /** One copy at a time, so an older version of a row can't land after a newer one. */
  const copyOnce = (): Promise<void> => {
    copying ??= copyAll().finally(() => { copying = null; });
    return copying;
  };
  const copy = (): Promise<void> =>
    copyOnce().then(
      () => {
        if (failures) log("The hosted database is saving again.");
        failures = 0;
      },
      (error: unknown) => {
        failures += 1;
        if (failures === 1) log(`The hosted database isn't saving. ${error instanceof Error ? error.message : ""} Trying again.`);
      },
    );

  const take = ({ name, key, merge }: Table, rows: readonly Row[]): void => {
    const ours = new Set(columnsOf(db, name).map((c) => c.name));
    const columns = Object.keys(rows[0]!).filter((c) => ours.has(c));
    const rest = columns.filter((c) => !key.includes(c));
    const onBoth = merge ? ` ON CONFLICT (${key.join(", ")}) DO UPDATE SET ${rest.map((c) => `${c} = excluded.${c}`).join(", ")} WHERE ${merge}` : "";
    const insert = db.prepare(`INSERT ${merge ? "" : "OR IGNORE "}INTO ${name} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})${onBoth}`);
    quietly(db, () => { for (const row of rows) insert.run(...columns.map((c) => row[c] ?? null)); });
  };

  const load = async (): Promise<void> => {
    await prepare();
    // What this file still holds goes first, so a change made here isn't taken for one that's missing there.
    await copyOnce();
    for (const table of TABLES) {
      const page = pageOf(table.name);
      let after = 0;
      for (;;) {
        const [rows = []] = await hosted.run([{ sql: `SELECT rowid AS mirror_row, * FROM ${table.name} WHERE rowid > ? ORDER BY rowid LIMIT ${page}`, args: [after] }]);
        if (rows.length) take(table, rows);
        if (rows.length < page) break;
        after = Number(rows.at(-1)!.mirror_row);
      }
    }
    // Talks deleted on either side, parts whose talk is gone, and browsers that are left out of the usage log.
    quietly(db, () => {
      db.exec("DELETE FROM sessions WHERE id IN (SELECT id FROM deleted_talks)");
      for (const name of ALL_OF_A_TALK) db.exec(`DELETE FROM ${name} WHERE session_id NOT IN (SELECT id FROM sessions)`);
      db.exec("DELETE FROM visits WHERE visitor IN (SELECT visitor FROM not_counted)");
    });
  };

  const next = (): void => {
    if (!running) return;
    const wait = failures ? Math.min(MAX_WAIT_MS, COPY_EVERY_MS * 2 ** Math.min(failures, 10)) : COPY_EVERY_MS;
    timer = setTimeout(() => { if (waiting()) void copy().finally(next); else next(); }, wait).unref();
  };

  return {
    load,
    copy,
    start: () => {
      running = true;
      next();
      for (const ms of LOOK_AGAIN_MS) later.push(setTimeout(() => { void load().catch(() => undefined); }, ms).unref());
    },
    stop: async () => {
      running = false;
      if (timer) clearTimeout(timer);
      later.forEach((t) => clearTimeout(t));
      await copying?.catch(() => undefined);
      if (waiting()) await copy();
    },
    state: () => ({ hosted: true, saved: ready && failures === 0, waiting: waiting() }),
  };
}

/** Loads before the server opens, but never keeps it closed for long: without an answer it opens and tries again. */
export async function loadFirst(mirror: Mirror, patienceMs = 25_000, retryMs = 5000, log: (message: string) => void = console.log): Promise<void> {
  let loaded = false;
  const loading = (async () => {
    for (;;) {
      try {
        await mirror.load();
        loaded = true;
        log("The hosted database is loaded.");
        return;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, retryMs));
      }
    }
  })();
  let patience: NodeJS.Timeout | undefined;
  await Promise.race([loading, new Promise<void>((resolve) => { patience = setTimeout(resolve, patienceMs); })]);
  clearTimeout(patience);
  if (!loaded) log("The hosted database hasn't answered. Ennam opens now, and loads it when it does.");
}
