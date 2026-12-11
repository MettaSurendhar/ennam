import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { openDatabase, type EnnamDatabase } from "../db/index.js";

// "Watch the demo": replayed AI answers, so it works with no key at all.
const KEYS = ["LLM_API_KEY", "LLM_MODEL", "LLM_FALLBACK_API_KEY"] as const;
let db: EnnamDatabase;
let dataDir: string;
let server: Server;
let base: string;
const saved: Record<string, string | undefined> = {};
const headers = { "X-Client-Id": "demo-browser", "Content-Type": "application/json" };
const post = (url: string, body?: unknown): Promise<Response> =>
  fetch(`${base}${url}`, { method: "POST", headers, body: body === undefined ? undefined : JSON.stringify(body) });

beforeEach(async () => {
  for (const key of KEYS) { saved[key] = process.env[key]; delete process.env[key]; }
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-demo-"));
  db = openDatabase(dataDir);
  server = createApp(db, dataDir).listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

afterEach(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  db.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
  for (const key of KEYS) if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
});

describe("Watch the demo", () => {
  it("replays understand, draft and a fix with no key, on a talk hidden from the list", async () => {
    const play = await (await post("/demo/play")).json() as { session: { id: string }; brief: string; fix: { segment_id: string; instruction: string } };
    const id = play.session.id;
    await post(`/sessions/${id}/messages`, { role: "user", kind: "transcript", content: play.brief, meta: { duration_ms: 30000 } });

    const understood = await post(`/sessions/${id}/understand`);
    expect(understood.status).toBe(200);
    const reading = await understood.json() as { title: string; key_terms: string[]; profile: { target_seconds: number } };
    expect(reading.title).toBeTruthy();

    const drafted = await post(`/sessions/${id}/generate`, { transcript: play.brief, profile: reading.profile, key_terms: reading.key_terms });
    expect(drafted.status).toBe(201);
    const fixed = await post(`/sessions/${id}/revise`, play.fix);
    expect(fixed.status).toBe(201);
    expect((await fixed.json() as { changed_segment_ids: string[] }).changed_segment_ids).toContain(play.fix.segment_id);

    const list = await (await fetch(`${base}/sessions`, { headers })).json() as { id: string }[];
    expect(list.some((s) => s.id === id)).toBe(false);
  }, 20_000);

  it("keeps one demo talk per browser", async () => {
    const first = await (await post("/demo/play")).json() as { session: { id: string } };
    await post("/demo/play");
    expect((await fetch(`${base}/sessions/${first.session.id}`, { headers })).status).toBe(404);
  });

  it("still asks for a key on any other talk", async () => {
    const created = await (await post("/sessions", { title: "Mine" })).json() as { id: string };
    await post(`/sessions/${created.id}/messages`, { role: "user", kind: "transcript", content: "A short brief." });
    const response = await post(`/sessions/${created.id}/understand`);
    expect(response.status).toBe(503);
  });
});
