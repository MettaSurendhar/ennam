import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type EnnamDatabase } from "../db/index.js";
import { seedDemoSessions } from "../seed/demoSessions.js";
import { createApp } from "../app.js";

// K5's server part (REHEARSAL.md §9): a run's numbers and script text, saved and read back.
let db: EnnamDatabase | undefined;
let dataDir: string | undefined;
let close: (() => Promise<void>) | undefined;

afterEach(async () => {
  await close?.();
  close = undefined;
  db?.close();
  db = undefined;
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
  dataDir = undefined;
});

async function start(): Promise<{ url: string; db: EnnamDatabase }> {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-runs-"));
  db = openDatabase(dataDir);
  seedDemoSessions(db, dataDir);
  const server = createApp(db, dataDir).listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  close = () => new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/sessions`, db };
}

const headers = { "X-Client-Id": "runs-browser", "Content-Type": "application/json" };

const metrics = (score: number, extra: Record<string, unknown> = {}) => ({
  v: 2, mode: "listen", focus_segment_id: null, duration_ms: 84_000, wpm: 142, score,
  parts: { accuracy: 37.5, key_terms: 15, pace: 15, fluency: 15, timing: 11.2 },
  max: { accuracy: 40, key_terms: 15 }, coverage: 0.94,
  key_terms: [{ term: "QR code", said: true }],
  fillers: { total: 2, top: [{ word: "um", count: 2 }] },
  slips: [{ segment_id: "s2", text: "and at the end, the register is still wrong" }],
  per_segment: [{ segment_id: "s1", said: 20, total: 20 }],
  ...extra,
});

async function ownTalk(url: string, base: EnnamDatabase): Promise<{ id: string; versionId: string }> {
  const session = await (await fetch(url, { method: "POST", headers, body: JSON.stringify({ title: "My talk", target_seconds: 90 }) })).json() as { id: string };
  const versionId = crypto.randomUUID();
  base.prepare("INSERT INTO flow_versions (id, session_id, version, flow_json, created_by) VALUES (?, ?, 1, ?, 'llm')")
    .run(versionId, session.id, JSON.stringify({ title: "T", language: "en", target_seconds: 90, segments: [], questions: [], flags: [] }));
  return { id: session.id, versionId };
}

const post = (url: string, id: string, body: unknown) =>
  fetch(`${url}/${id}/rehearsals`, { method: "POST", headers, body: JSON.stringify(body) });

describe("saving runs", () => {
  it("the sample comes with the demo's run, scored 52, and its saved report", async () => {
    const { url } = await start();
    const detail = await (await fetch(`${url}/demo-ennam-pitch`, { headers })).json() as { last_rehearsals: { id: string; target_ms: number; has_report: boolean; metrics: { score: number; sample: boolean } | null }[] };
    expect(detail.last_rehearsals.map((r) => r.metrics?.score)).toEqual([52]);
    const run = detail.last_rehearsals[0]!;
    expect(run).toMatchObject({ target_ms: 52_000, has_report: true, metrics: { sample: true } });
    const report = await fetch(`${url}/demo-ennam-pitch/rehearsals/${run.id}/report`, { headers });
    expect(report.status).toBe(200);
    expect(await report.json()).toMatchObject({ report: { report: { score: 52 }, review: { source: "pass" } } });
    // Reseeding on the next boot doesn't add it twice.
    seedDemoSessions(db!, dataDir!);
    const again = await (await fetch(`${url}/demo-ennam-pitch`, { headers })).json() as { last_rehearsals: unknown[] };
    expect(again.last_rehearsals).toHaveLength(1);
  });

  it("saves a run's metrics, returns them parsed, and puts the score in the run's message", async () => {
    const { url, db: base } = await start();
    const talk = await ownTalk(url, base);
    const response = await post(url, talk.id, { version_id: talk.versionId, wpm: 0, duration_ms: 84_000, target_ms: 90_000, per_segment: [], metrics: metrics(81) });
    expect(response.status).toBe(201);
    expect(((await response.json()) as { metrics: { score: number } }).metrics.score).toBe(81);
    const detail = await (await fetch(`${url}/${talk.id}`, { headers })).json() as { last_rehearsals: { metrics: { score: number; slips: unknown[] } }[]; messages: { kind: string; meta: { score?: number; mode?: string } | null }[] };
    expect(detail.last_rehearsals[0]!.metrics.score).toBe(81);
    expect(detail.last_rehearsals[0]!.metrics.slips).toHaveLength(1);
    const row = base.prepare("SELECT meta_json FROM messages WHERE session_id = ? AND kind = 'rehearsal'").get(talk.id) as { meta_json: string };
    expect(JSON.parse(row.meta_json)).toMatchObject({ score: 81, mode: "listen" });
  });

  it("takes any pace from 0 to 400 words a minute", async () => {
    const { url, db: base } = await start();
    const talk = await ownTalk(url, base);
    const run = (wpm: number) => post(url, talk.id, { version_id: talk.versionId, wpm, duration_ms: 1000, target_ms: null, per_segment: [] });
    expect((await run(400)).status).toBe(201);
    expect((await run(60)).status).toBe(201);
    expect((await run(401)).status).toBe(400);
  });

  it("refuses anything that isn't numbers and script text: an extra field, or a filler not on the list", async () => {
    const { url, db: base } = await start();
    const talk = await ownTalk(url, base);
    const run = (m: unknown) => post(url, talk.id, { version_id: talk.versionId, wpm: 130, duration_ms: 1000, target_ms: null, per_segment: [], metrics: m });
    expect((await run(metrics(80, { heard: "what the speaker said" }))).status).toBe(400);
    expect((await run(metrics(80, { fillers: { total: 1, top: [{ word: "honestly", count: 1 }] } }))).status).toBe(400);
    expect((base.prepare("SELECT COUNT(*) AS n FROM rehearsals WHERE session_id = ?").get(talk.id) as { n: number }).n).toBe(0);
  });

  it("a copy of the demo keeps its runs, metrics included", async () => {
    const { url } = await start();
    const copy = await (await fetch(`${url}/demo-ennam-pitch/duplicate`, { method: "POST", headers })).json() as { id: string };
    const detail = await (await fetch(`${url}/${copy.id}`, { headers })).json() as { last_rehearsals: { metrics: { score: number } | null }[] };
    expect(detail.last_rehearsals.map((r) => r.metrics?.score)).toEqual([52]);
  });

  it("demo talks stay read-only", async () => {
    const { url } = await start();
    expect((await post(url, "demo-ennam-pitch", { version_id: crypto.randomUUID(), wpm: 130, duration_ms: 1000, target_ms: null, per_segment: [] })).status).toBe(403);
  });

  it("saves the run's full report, minus anything heard, and serves it again", async () => {
    const { url, db: base } = await start();
    const talk = await ownTalk(url, base);
    const report = savedReport();
    const saved = await post(url, talk.id, { version_id: talk.versionId, wpm: 130, duration_ms: 84_000, target_ms: null, per_segment: [], metrics: metrics(81), report });
    expect(saved.status).toBe(201);
    const run = await saved.json() as { id: string; has_report: boolean };
    expect(run.has_report).toBe(true);
    const back = await fetch(`${url}/${talk.id}/rehearsals/${run.id}/report`, { headers });
    expect(back.status).toBe(200);
    expect(((await back.json()) as { report: unknown }).report).toEqual(report);
    // Another browser's key can't read it.
    expect((await fetch(`${url}/${talk.id}/rehearsals/${run.id}/report`, { headers: { "X-Client-Id": "someone-else" } })).status).toBe(404);
  });

  it("refuses a report that carries what was heard", async () => {
    const { url, db: base } = await start();
    const talk = await ownTalk(url, base);
    const withHeard = savedReport({ review: { ...savedReport().review, heard: [{ word: "something said", startMs: 0, endMs: 1 }] } });
    expect((await post(url, talk.id, { version_id: talk.versionId, wpm: 130, duration_ms: 1000, target_ms: null, per_segment: [], report: withHeard })).status).toBe(400);
    const offList = savedReport({ report: { score: 80, fillers: { total: 1, top: [{ word: "honestly", count: 1 }] } } });
    expect((await post(url, talk.id, { version_id: talk.versionId, wpm: 130, duration_ms: 1000, target_ms: null, per_segment: [], report: offList })).status).toBe(400);
  });

  it("a run saved without a report has none to serve", async () => {
    const { url, db: base } = await start();
    const talk = await ownTalk(url, base);
    const run = await (await post(url, talk.id, { version_id: talk.versionId, wpm: 130, duration_ms: 1000, target_ms: null, per_segment: [] })).json() as { id: string; has_report: boolean };
    expect(run.has_report).toBe(false);
    expect((await fetch(`${url}/${talk.id}/rehearsals/${run.id}/report`, { headers })).status).toBe(404);
  });
});

function savedReport(extra: Record<string, unknown> = {}) {
  return {
    v: 1, focus_segment_id: null, focus_label: "", secs: 84,
    script: { words: [{ raw: "Good", n: "good", seg: 0, segmentId: "s1", stress: false, slow: false, small: false }], segs: [{ segmentId: "s1", title: "Opening" }] },
    report: { score: 81, verdict: "Almost ready.", fillers: { total: 0, top: [] } },
    delivery: { pauses: [], slows: [] },
    review: { source: "pass", times: { saidAt: [120], endAt: [480] }, stress: [], lines: [], pace: [], speechSecs: 0.4 },
    ...extra,
  };
}
