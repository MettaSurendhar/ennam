import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type EnnamDatabase } from "../db/index.js";
import { seedDemoSessions } from "../seed/demoSessions.js";
import { createApp } from "../app.js";

let db: EnnamDatabase | undefined;
let dataDir: string | undefined;

afterEach(() => {
  db?.close();
  db = undefined;
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
  dataDir = undefined;
});

describe("session API", () => {
  it("lists and fetches the seeded demo through REST", async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-api-"));
    db = openDatabase(dataDir);
    seedDemoSessions(db, dataDir);

    const app = createApp(db, dataDir);
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    const headers = { "X-Client-Id": "api-test-browser" };

    const listResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions`, { headers });
    expect(listResponse.status).toBe(200);
    const sessions = await listResponse.json() as Array<{ id: string; is_demo: number }>;
    const demo = sessions.find((session) => session.is_demo === 1);
    expect(demo).toBeDefined();

    const detailResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${demo!.id}`, { headers });
    expect(detailResponse.status).toBe(200);
    const detail = await detailResponse.json() as {
      session: { title: string };
      assets: unknown[];
      segment_assets: unknown[];
    };
    expect(detail.session.title).toBe("Ennam speaking coach app overview");
    expect(detail.assets).toHaveLength(0);
    expect(detail.segment_assets).toHaveLength(0);

    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  it("creates an owned session and rejects demo mutation", async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-api-"));
    db = openDatabase(dataDir);
    seedDemoSessions(db, dataDir);

    const app = createApp(db, dataDir);
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    const headers = { "X-Client-Id": "owned-browser", "Content-Type": "application/json" };

    const createResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "My talk", target_seconds: 180 }),
    });
    expect(createResponse.status).toBe(201);

    const demoResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions`, { headers });
    const sessions = await demoResponse.json() as Array<{ id: string; is_demo: number }>;
    const demo = sessions.find((session) => session.is_demo === 1)!;

    const patchResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${demo.id}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ title: "Changed" }),
    });
    expect(patchResponse.status).toBe(403);
    const patchBody = await patchResponse.json();
    expect(patchBody).toEqual({
      error: { code: "READ_ONLY_DEMO", message: "Demo sessions are read-only." },
    });

    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  it("saves a rehearsal for an owned session", async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-api-"));
    db = openDatabase(dataDir);
    seedDemoSessions(db, dataDir);

    const app = createApp(db, dataDir);
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    const headers = { "X-Client-Id": "rehearsal-browser", "Content-Type": "application/json" };

    const createResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "Rehearsal talk", target_seconds: 180 }),
    });
    const session = await createResponse.json() as { id: string };
    const versionId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO flow_versions (id, session_id, version, flow_json, created_by)
      VALUES (?, ?, 1, ?, 'llm')
    `).run(versionId, session.id, JSON.stringify({
      title: "Test", language: "en", target_seconds: 180, segments: [], questions: [], flags: [],
    }));

    const rehearsalResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${session.id}/rehearsals`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        version_id: versionId,
        wpm: 130,
        duration_ms: 180000,
        target_ms: 180000,
        per_segment: [{ segment_id: "s1", ms: 180000 }],
      }),
    });
    expect(rehearsalResponse.status).toBe(201);
    const rehearsal = await rehearsalResponse.json() as { wpm: number; duration_ms: number };
    expect(rehearsal.wpm).toBe(130);
    expect(rehearsal.duration_ms).toBe(180000);

    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  it("stores a transcript and target time for an owned session", async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-api-"));
    db = openDatabase(dataDir);
    seedDemoSessions(db, dataDir);

    const app = createApp(db, dataDir);
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    const headers = { "X-Client-Id": "recorder-browser", "Content-Type": "application/json" };

    const createResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "Recorded talk" }),
    });
    const session = await createResponse.json() as { id: string };

    const patchResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${session.id}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ target_seconds: 180 }),
    });
    expect(patchResponse.status).toBe(200);

    const messageResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${session.id}/messages`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        role: "user",
        kind: "transcript",
        content: "Naan en project pathi solren.",
        meta: { duration_ms: 42000, lang: "ta-IN" },
      }),
    });
    expect(messageResponse.status).toBe(201);
    const message = await messageResponse.json() as { kind: string; content: string };
    expect(message.kind).toBe("transcript");
    expect(message.content).toBe("Naan en project pathi solren.");

    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  it("returns KEY_NOT_SET before provider access", async () => {
    const previousKey = process.env.LLM_API_KEY;
    delete process.env.LLM_API_KEY;
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-api-"));
    db = openDatabase(dataDir);
    seedDemoSessions(db, dataDir);

    const app = createApp(db, dataDir);
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    const headers = { "X-Client-Id": "keyless-browser", "Content-Type": "application/json" };

    const createResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "Keyless talk" }),
    });
    const session = await createResponse.json() as { id: string };

    const generateResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${session.id}/generate`, {
      method: "POST",
      headers,
      body: JSON.stringify({ transcript: "A spoken explanation for a college project." }),
    });
    expect(generateResponse.status).toBe(503);
    expect(await generateResponse.json()).toEqual({
      error: { code: "KEY_NOT_SET", message: "No AI key is set." },
    });

    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    if (previousKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = previousKey;
  });

  it("uploads, reorders, assigns, and deletes an image asset", async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-api-"));
    db = openDatabase(dataDir);
    seedDemoSessions(db, dataDir);

    const app = createApp(db, dataDir);
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    const headers = { "X-Client-Id": "slides-browser" };

    const createResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Slides talk" }),
    });
    const session = await createResponse.json() as { id: string };

    const form = new FormData();
    form.append("files", new Blob(["fake-png"], { type: "image/png" }), "slide.png");
    const uploadResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${session.id}/assets`, {
      method: "POST",
      headers,
      body: form,
    });
    expect(uploadResponse.status).toBe(201);
    const uploaded = await uploadResponse.json() as { id: string }[];

    const patchResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${session.id}/assets`, {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify([{ id: uploaded[0]!.id, position: 0, label: "Architecture" }]),
    });
    expect(patchResponse.status).toBe(200);

    const assignResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${session.id}/segments/s2/asset`, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ asset_id: uploaded[0]!.id }),
    });
    expect(assignResponse.status).toBe(200);

    const deleteResponse = await fetch(`http://127.0.0.1:${address.port}/api/assets/${uploaded[0]!.id}`, {
      method: "DELETE",
      headers,
    });
    expect(deleteResponse.status).toBe(204);

    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  it("returns KEY_NOT_SET for revision before provider access", async () => {
    const previousKey = process.env.LLM_API_KEY;
    delete process.env.LLM_API_KEY;
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-api-"));
    db = openDatabase(dataDir);
    seedDemoSessions(db, dataDir);

    const app = createApp(db, dataDir);
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    const headers = { "X-Client-Id": "revise-browser", "Content-Type": "application/json" };

    const sessionsResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions`, { headers });
    const sessions = await sessionsResponse.json() as { id: string; is_demo: number }[];
    const demo = sessions.find((session) => session.is_demo === 1)!;
    const duplicateResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${demo.id}/duplicate`, {
      method: "POST",
      headers,
    });
    const copy = await duplicateResponse.json() as { id: string };

    const reviseResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${copy.id}/revise`, {
      method: "POST",
      headers,
      body: JSON.stringify({ instruction: "Make the second point simpler" }),
    });
    expect(reviseResponse.status).toBe(503);
    expect(await reviseResponse.json()).toEqual({
      error: { code: "KEY_NOT_SET", message: "No AI key is set." },
    });

    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    if (previousKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = previousKey;
  });

  it("exports the demo flow as markdown, text, and JSON", async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-api-"));
    db = openDatabase(dataDir);
    seedDemoSessions(db, dataDir);

    const app = createApp(db, dataDir);
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    const headers = { "X-Client-Id": "export-browser" };

    const sessionsResponse = await fetch(`http://127.0.0.1:${address.port}/api/sessions`, { headers });
    const sessions = await sessionsResponse.json() as { id: string; is_demo: number }[];
    const demo = sessions.find((session) => session.is_demo === 1)!;

    for (const format of ["md", "txt", "json"]) {
      const response = await fetch(`http://127.0.0.1:${address.port}/api/sessions/${demo.id}/export?format=${format}`, { headers });
      expect(response.status).toBe(200);
      expect((await response.text()).length).toBeGreaterThan(100);
    }

    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });
});
