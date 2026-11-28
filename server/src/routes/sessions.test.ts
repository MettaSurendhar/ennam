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
    expect(detail.session.title).toBe("College attendance app talk");
    expect(detail.assets).toHaveLength(3);
    expect(detail.segment_assets).toHaveLength(3);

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
});
