import fs from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { openDatabase, type EnnamDatabase } from "../db/index.js";
import { beat, countDone, usageLog, usageSummary } from "../db/repo/visits.js";

// The usage log: what's counted, who can see it, and that nothing personal is in it.

const KEYS = ["USAGE_KEY", "SHOW_USAGE_FROM"] as const;
const SCRIPT = "Good morning, everyone. How many of you lost time to roll call today?\n\nOur app marks attendance with a QR code. We tested it with 60 students.\n\nThank you for listening. Please try it.";
const START = Date.parse("2026-12-16T10:00:00Z");
const MINUTE = 60_000;
const seen = (active: number) => ({ active_secs: active, timezone: "Asia/Kolkata", device: "phone" as const });

let db: EnnamDatabase;
let dir: string;
let server: Server;
let api: string;
const saved: Record<string, string | undefined> = {};
const call = (method: string, url: string, body?: unknown, client = "browser-one", key?: string): Promise<Response> =>
  fetch(`${api}${url}`, { method, headers: { "X-Client-Id": client, "Content-Type": "application/json", ...(key ? { "X-Usage-Key": key } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });

beforeEach(async () => {
  for (const key of KEYS) { saved[key] = process.env[key]; delete process.env[key]; }
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-visits-"));
  db = openDatabase(dir);
  server = createApp(db, dir).listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  api = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});
afterEach(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
  for (const key of KEYS) if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
});

describe("what's counted", () => {
  it("is one visit until you've been away for half an hour", () => {
    beat(db, "a", seen(0), START);
    beat(db, "a", seen(60), START + MINUTE);
    beat(db, "a", seen(60), START + 25 * MINUTE);
    beat(db, "a", seen(0), START + 56 * MINUTE);
    expect(usageSummary(db)).toMatchObject({ visitors: 1, visits: 2, active_secs: 120 });
  });

  it("can't claim more active time than has passed", () => {
    beat(db, "a", seen(0), START);
    for (let i = 0; i < 20; i += 1) beat(db, "a", seen(120), START + MINUTE);
    expect(usageSummary(db).active_secs).toBe(60);
  });

  it("counts people who did something, and who came back on another day in India", () => {
    beat(db, "only looked", seen(0), START);
    countDone(db, "a", "scripts", 0, START);
    countDone(db, "a", "rehearsals", 90, START + MINUTE);
    countDone(db, "a", "rehearsals", 30, START + 24 * 60 * MINUTE);
    countDone(db, "b", "drafts", 0, START);
    countDone(db, "b", "changes", 0, START + 2 * 60 * MINUTE); // later the same day
    expect(usageSummary(db)).toMatchObject({ visitors: 3, people: 2, came_back: 1, visits: 5, rehearsals: 2, practised_secs: 120, since: "2026-12-16 10:00:00" });
  });

  it("numbers people in the order they came, and keeps no key, name or words", async () => {
    countDone(db, "first-browser-key", "scripts", 0, START);
    beat(db, "second-browser-key", seen(0), START + MINUTE);
    beat(db, "first-browser-key", seen(0), START + 60 * MINUTE);
    expect(usageLog(db).map((v) => v.user)).toEqual([1, 2, 1]);
    const everything = JSON.stringify([usageLog(db), db.prepare("SELECT * FROM visits").all()]);
    expect(everything).not.toMatch(/browser-key/);
    expect(Object.keys(usageLog(db)[0]!).sort()).toEqual(["active_secs", "changes", "device", "drafts", "last_at", "practised_secs", "rehearsals", "scripts", "started_at", "timezone", "user"]);
  });

  it("counts a pasted script and its rehearsal through the app, but not the demo", async () => {
    const session = await (await call("POST", "/sessions/script", { text: SCRIPT })).json() as { id: string };
    const detail = await (await call("GET", `/sessions/${session.id}`)).json() as { latest_flow: { id: string } };
    const run = (id: string, version: string) => call("POST", `/sessions/${id}/rehearsals`, { version_id: version, wpm: 120, duration_ms: 45_000, target_ms: null, per_segment: [] });
    expect((await run(session.id, detail.latest_flow.id)).status).toBe(201);
    const demo = (await (await call("POST", "/demo/play", {}, "demo-viewer")).json() as { session: { id: string } }).session;
    expect((await call("POST", `/sessions/${demo.id}/generate`, { transcript: "The demo's brief" }, "demo-viewer")).status).toBe(201);
    expect(usageSummary(db)).toMatchObject({ people: 1, scripts: 1, drafts: 0, rehearsals: 1, practised_secs: 45 });
  });
});

describe("who sees it", () => {
  it("Home gets totals only once enough people have used Ennam", async () => {
    process.env.SHOW_USAGE_FROM = "2";
    const totals = async () => (await (await call("GET", "/visits/totals")).json() as { totals: unknown }).totals;
    countDone(db, "a", "rehearsals", 3600);
    beat(db, "only looked", seen(0));
    expect(await totals()).toBeNull();
    countDone(db, "b", "rehearsals", 60);
    expect(await totals()).toEqual({ people: 2, rehearsals: 2, practised_secs: 3660 });
  });

  it("the log needs the owner's key, and guessing is slowed down", async () => {
    expect((await call("GET", "/visits/log")).status).toBe(503);
    process.env.USAGE_KEY = "the-owner's-key";
    expect((await call("GET", "/visits/log")).status).toBe(403);
    expect((await call("GET", "/visits/log", undefined, "browser-one", "the-owner's-key")).status).toBe(200);
    for (let i = 0; i < 10; i += 1) await call("GET", "/visits/log", undefined, "browser-one", "wrong");
    expect((await call("GET", "/visits/log", undefined, "browser-one", "wrong")).status).toBe(429);
  });

  it("leaves the developer's own browser out, past and future", async () => {
    process.env.USAGE_KEY = "key";
    await call("POST", "/visits", seen(0));
    await call("POST", "/visits", seen(0), "someone-else");
    expect((await call("POST", "/visits/leave-out", undefined, "browser-one")).status).toBe(403);
    expect((await call("POST", "/visits/leave-out", undefined, "browser-one", "key")).status).toBe(204);
    await call("POST", "/visits", seen(0));
    await call("POST", "/sessions/script", { text: SCRIPT });
    const log = await (await call("GET", "/visits/log", undefined, "browser-one", "key")).json() as { summary: { visitors: number }; this_browser_counts: boolean };
    expect(log).toMatchObject({ summary: { visitors: 1 }, this_browser_counts: false });
  });

  it("refuses odd input, and drops a timezone that isn't one", async () => {
    expect((await call("POST", "/visits", { active_secs: 9999 })).status).toBe(400);
    expect((await call("POST", "/visits", { active_secs: 0, timezone: "=cmd()", device: "toaster" })).status).toBe(204);
    expect(usageLog(db)[0]).toMatchObject({ timezone: null, device: null });
  });
});
