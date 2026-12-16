import Database from "better-sqlite3";
import fs from "node:fs";
import http, { type Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type EnnamDatabase } from "../index.js";
import { addFlowVersion, listFlowVersions } from "../repo/flows.js";
import { addMaterial, deleteMaterial, listMaterialTexts } from "../repo/materials.js";
import { addMessage, listMessages } from "../repo/messages.js";
import { addRehearsal, listRehearsals } from "../repo/rehearsals.js";
import { createDemoPlay, createSession, deleteSession, getSession, listSessions, updateSession } from "../repo/sessions.js";
import { countDone, usageSummary } from "../repo/visits.js";
import { takeDaily } from "../../lib/dailyLimits.js";
import { seedDemoSessions } from "../../seed/demoSessions.js";
import { createMirror, loadFirst, type Mirror } from "./mirror.js";
import { hostedConfig, turso, type HostedDatabase } from "./turso.js";

// Turso, played here by SQLite behind the same HTTP calls. Set LIBSQL_TEST_URL to run these against Turso's own
// server instead (docker run -p 8080:8080 ghcr.io/tursodatabase/libsql-server:latest).
const REAL = process.env.LIBSQL_TEST_URL;
const TABLES = ["sessions", "messages", "flow_versions", "materials", "rehearsals", "daily_use", "visits", "not_counted", "deleted_talks"];

type Call = { type: string; stmt?: { sql: string; args: { type: string; value?: string }[] } };
let store: Database.Database;
let server: Server;
let hosted: HostedDatabase;
let up = true;
let calls = 0;
const dirs: string[] = [];
const opened: { db: EnnamDatabase; mirror: Mirror }[] = [];

beforeEach(async () => {
  up = true;
  calls = 0;
  store = new Database(":memory:");
  server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk: Buffer) => { body += chunk.toString(); });
    request.on("end", () => {
      calls += 1;
      if (!up) { response.writeHead(503).end(); return; }
      if (request.url !== "/v2/pipeline" || request.headers.authorization !== "Bearer secret-token") { response.writeHead(401).end(); return; }
      const results = (JSON.parse(body) as { requests: Call[] }).requests.map(({ type, stmt }) => {
        if (!stmt) return { type: "ok", response: { type } };
        try {
          const statement = store.prepare(stmt.sql);
          const args = stmt.args.map((a) => (a.type === "null" ? null : a.type === "integer" ? Number(a.value) : a.value!));
          if (!statement.reader) { statement.run(...args); return { type: "ok", response: { type, result: { cols: [], rows: [] } } }; }
          const rows = statement.raw().all(...args) as (string | number | null)[][];
          return { type: "ok", response: { type, result: {
            cols: statement.columns().map((c) => ({ name: c.name })),
            rows: rows.map((row) => row.map((v) => (v === null ? { type: "null" } : { type: typeof v === "number" ? "integer" : "text", value: String(v) }))),
          } } };
        } catch (error) {
          return { type: "error", error: { message: String(error) } };
        }
      });
      response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ baton: null, base_url: null, results }));
    });
  }).listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  hosted = turso({ url: REAL ?? `http://127.0.0.1:${(server.address() as AddressInfo).port}`, token: "secret-token" });
  if (REAL) await hosted.run(TABLES.map((name) => ({ sql: `DROP TABLE IF EXISTS ${name}` })));
});

afterEach(async () => {
  for (const { db, mirror } of opened.splice(0)) { up = true; await mirror.stop(); db.close(); }
  await new Promise<void>((resolve) => { server.close(() => resolve()); server.closeAllConnections(); });
  store.close();
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

/** A server with an empty disk, as a free host starts one. */
function boot(): { db: EnnamDatabase; mirror: Mirror } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-mirror-"));
  dirs.push(dir);
  const db = openDatabase(dir, "ennam-hosted.db");
  const place = { db, mirror: createMirror(db, hosted, () => undefined) };
  opened.push(place);
  return place;
}
const rows = async (table: string): Promise<number> => Number((await hosted.run([{ sql: `SELECT COUNT(*) AS n FROM ${table}` }]))[0]![0]!.n);
const FLOW = JSON.stringify({ title: "It's “quoted” — தமிழ் \n new line", segments: [] });

function talk(db: EnnamDatabase, title: string): string {
  const { id } = createSession(db, "me", { title });
  addMessage(db, id, { role: "user", kind: "transcript", content: "Namma project pathi பேசணும்", meta: { language: "ta" } });
  const version = addFlowVersion(db, id, FLOW, "llm");
  addFlowVersion(db, id, FLOW, "user", undefined, { label: "You edited part 1" });
  addMaterial(db, id, { name: "notes.txt", kind: "txt", text: "Sixty students", words: 2 });
  addRehearsal(db, id, { version_id: version.id, wpm: 120, duration_ms: 30_000, target_ms: null, per_segment: [], report: { v: 1 } });
  return id;
}
const all = (db: EnnamDatabase, id: string) => ({
  session: getSession(db, id, "me"), messages: listMessages(db, id), versions: listFlowVersions(db, id), runs: listRehearsals(db, id), files: listMaterialTexts(db, id),
});

describe("the hosted database", () => {
  it("gives everything back, exactly, to a server that starts with an empty disk", async () => {
    const before = boot();
    const ids = [talk(before.db, "One"), talk(before.db, "Two")];
    countDone(before.db, "me", "rehearsals", 30);
    process.env.FREE_DRAFTS_PER_DAY = "1";
    takeDaily(before.db, "me", "draft");
    await before.mirror.copy();
    expect(before.mirror.state()).toEqual({ hosted: true, saved: true, waiting: 0 });

    const after = boot();
    await after.mirror.load();
    for (const id of ids) expect(all(after.db, id)).toEqual(all(before.db, id));
    expect(usageSummary(after.db)).toEqual(usageSummary(before.db));
    expect(() => takeDaily(after.db, "me", "draft")).toThrow(/today's AI draft/);
    delete process.env.FREE_DRAFTS_PER_DAY;
    // What was only loaded isn't sent back, and the new server's own changes are.
    expect(after.mirror.state()).toMatchObject({ waiting: 0 });
    updateSession(after.db, ids[0]!, "me", { title: "Renamed" });
    await after.mirror.copy();
    const third = boot();
    await third.mirror.load();
    expect(getSession(third.db, ids[0]!, "me")?.title).toBe("Renamed");
    expect(third.db.pragma("foreign_key_check")).toEqual([]);
  });

  it("removes what was deleted: a file, and a whole talk with its parts", async () => {
    const before = boot();
    const [kept, gone] = [talk(before.db, "Kept"), talk(before.db, "Gone")];
    await before.mirror.copy();
    deleteMaterial(before.db, kept, (before.db.prepare("SELECT id FROM materials WHERE session_id = ?").get(kept) as { id: string }).id);
    deleteSession(before.db, gone, "me");
    await before.mirror.copy();
    expect([await rows("sessions"), await rows("messages"), await rows("materials")]).toEqual([1, 2, 0]);
    const after = boot();
    await after.mirror.load();
    expect(listSessions(after.db, "me").map((s) => s.id)).toEqual([kept]);
  });

  it("never copies the samples, or the demo's talk", async () => {
    const { db, mirror } = boot();
    seedDemoSessions(db, dirs.at(-1)!);
    const demo = createDemoPlay(db, "me");
    addMessage(db, demo.id, { role: "user", kind: "transcript", content: "The demo's brief" });
    talk(db, "Mine");
    await mirror.copy();
    expect([await rows("sessions"), await rows("messages")]).toEqual([1, 2]);
  });

  it("copes with a deploy: the new server picks up what the old one saved after it started", async () => {
    const old = boot();
    const [renamed, deleted] = [talk(old.db, "First"), talk(old.db, "To delete")];
    old.db.prepare("UPDATE sessions SET updated_at = '2026-01-01 00:00:00'").run();
    await old.mirror.copy();
    const fresh = boot();
    await fresh.mirror.load();
    const late = talk(old.db, "Made on the old server");
    updateSession(old.db, renamed, "me", { title: "Renamed on the old server" });
    deleteSession(old.db, deleted, "me");
    await old.mirror.copy();
    await fresh.mirror.load();
    expect(all(fresh.db, late)).toEqual(all(old.db, late));
    expect(getSession(fresh.db, renamed, "me")?.title).toBe("Renamed on the old server");
    expect(getSession(fresh.db, deleted, "me")).toBeUndefined();
    expect(listMessages(fresh.db, deleted)).toEqual([]);
  });

  it.skipIf(REAL)("keeps working while the hosted database is down, and catches up", async () => {
    const said: string[] = [];
    const { db } = boot();
    const mirror = createMirror(db, hosted, (m) => said.push(m));
    up = false;
    const id = talk(db, "Offline");
    await mirror.copy();
    await mirror.copy();
    expect(mirror.state()).toMatchObject({ saved: false });
    expect(mirror.state().waiting).toBeGreaterThan(0);
    up = true;
    await mirror.copy();
    expect(mirror.state()).toEqual({ hosted: true, saved: true, waiting: 0 });
    expect(await rows("sessions")).toBe(1);
    expect(said).toHaveLength(2); // once when it stopped, once when it was back
    expect(said.join(" ")).not.toMatch(/secret-token|Offline|Namma/);
    expect(getSession(db, id, "me")?.title).toBe("Offline");
  });

  it.skipIf(REAL)("opens without the hosted database when it doesn't answer, then loads it and keeps both sides", async () => {
    const before = boot();
    const saved = talk(before.db, "Saved");
    await before.mirror.copy();
    up = false;
    const after = boot();
    await loadFirst(after.mirror, 50, 20, () => undefined);
    const made = talk(after.db, "Made meanwhile");
    up = true;
    for (let i = 0; i < 100 && !getSession(after.db, saved, "me"); i += 1) await new Promise((resolve) => setTimeout(resolve, 20));
    expect(listSessions(after.db, "me").map((s) => s.id).sort()).toEqual([saved, made].sort());
    expect(await rows("sessions")).toBe(2);
  });

  it("copies a lot of talks in several calls, in order", async () => {
    const before = boot();
    const { id } = createSession(before.db, "me", { title: "Long" });
    for (let i = 0; i < 250; i += 1) addMessage(before.db, id, { role: "user", kind: "note", content: `${i} ${"x".repeat(i % 50 ? 10 : 60_000)}` });
    await before.mirror.copy();
    if (!REAL) expect(calls).toBeGreaterThan(5);
    const after = boot();
    await after.mirror.load();
    expect(listMessages(after.db, id)).toEqual(listMessages(before.db, id));
  }, 20_000);

  it("adds a column the hosted table doesn't have yet", async () => {
    await hosted.run([{ sql: "CREATE TABLE visits (id TEXT, visitor TEXT, PRIMARY KEY (id))" }]);
    const { db, mirror } = boot();
    countDone(db, "me", "scripts");
    await mirror.copy();
    expect((await hosted.run([{ sql: "SELECT scripts FROM visits" }]))[0]).toEqual([{ scripts: 1 }]);
  });
});

describe("its address", () => {
  const saved = { url: process.env.TURSO_DATABASE_URL, token: process.env.TURSO_AUTH_TOKEN };
  const given = (url: string, token = "t") => { process.env.TURSO_DATABASE_URL = url; process.env.TURSO_AUTH_TOKEN = token; return hostedConfig()?.url ?? null; };
  afterEach(() => {
    if (saved.url === undefined) delete process.env.TURSO_DATABASE_URL; else process.env.TURSO_DATABASE_URL = saved.url;
    if (saved.token === undefined) delete process.env.TURSO_AUTH_TOKEN; else process.env.TURSO_AUTH_TOKEN = saved.token;
  });

  it("takes Turso's own form, needs both values, and never sends the token unencrypted", () => {
    expect(given(" libsql://ennam-me.turso.io ")).toBe("https://ennam-me.turso.io");
    expect(given("turso://ennam-me.turso.io/")).toBe("https://ennam-me.turso.io");
    expect(given("http://ennam-me.turso.io")).toBeNull();
    expect(given("libsql://ennam-me.turso.io", "")).toBeNull();
    expect(given("")).toBeNull();
  });
});
