import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type EnnamDatabase } from "../db/index.js";
import { seedDemoSessions } from "../seed/demoSessions.js";
import { createApp } from "../app.js";

let db: EnnamDatabase;
let dataDir: string;
let server: Server;
let base: string;
const headers = { "X-Client-Id": "security-browser" };

beforeEach(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-security-"));
  db = openDatabase(dataDir);
  seedDemoSessions(db, dataDir);
  server = createApp(db, dataDir).listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  db.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

async function newTalk(): Promise<string> {
  const response = await fetch(`${base}/api/sessions`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Security talk" }),
  });
  return (await response.json() as { id: string }).id;
}

function upload(talkId: string, body: string, type: string, name: string): Promise<Response> {
  const form = new FormData();
  form.append("files", new Blob([body], { type }), name);
  return fetch(`${base}/api/sessions/${talkId}/assets`, { method: "POST", headers, body: form });
}

function expectSecurityHeaders(response: Response): void {
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.headers.get("x-frame-options")).toBe("DENY");
  expect(response.headers.get("permissions-policy")).toBe("microphone=(self)");
}

describe("WP1 security", () => {
  it("refuses an SVG upload, whatever type it claims", async () => {
    const talkId = await newTalk();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`;
    for (const type of ["image/svg+xml", "image/png"]) {
      const response = await upload(talkId, svg, type, "logo.svg");
      expect(response.status).toBe(415);
      const body = await response.json() as { error: { code: string; message: string } };
      expect(body.error.code).toBe("UNSUPPORTED_FILE");
      expect(body.error.message).not.toContain("SVG");
    }
    expect(fs.readdirSync(path.join(dataDir, "uploads")).filter((name) => name.endsWith(".svg"))).toEqual([]);
  });

  it("sends the security headers on API answers, errors and the page", async () => {
    expectSecurityHeaders(await fetch(`${base}/api/health`));
    expectSecurityHeaders(await fetch(`${base}/api/sessions/nope`, { headers }));
    expectSecurityHeaders(await fetch(`${base}/api/sessions`));
    expectSecurityHeaders(await fetch(`${base}/`));
  });

  it("serves an uploaded file sandboxed, inline and with its own type", async () => {
    const talkId = await newTalk();
    const uploaded = await (await upload(talkId, "fake-png", "image/png", "slide.png")).json() as { id: string }[];
    const response = await fetch(`${base}/api/assets/${uploaded[0]!.id}/file`, { headers });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("content-disposition")).toBe("inline");
    const policy = response.headers.get("content-security-policy") ?? "";
    expect(policy).toContain("sandbox");
    expect(policy).toContain("default-src 'none'");
    expectSecurityHeaders(response);
  });
});
