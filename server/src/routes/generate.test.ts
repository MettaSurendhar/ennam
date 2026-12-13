import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { openDatabase, type EnnamDatabase } from "../db/index.js";

const PROVIDER = "https://llm.test/v1";
const ENV = { LLM_PROVIDER: "openai-compatible", LLM_API_KEY: "test-key", LLM_MODEL: "test-model", LLM_BASE_URL: PROVIDER };
const BRIEF = "Namma project QR code attendance app. Roll call ku anju nimisham waste aagudhu. Sixty students vechu test pannom, ellarukkum one minute kulla mark aayiduchu.";

const filler = (n: number) => Array.from({ length: n }, (_, i) => ["and", "then", "it", "works"][i % 4]).join(" ");
const part = (i: number, last: number, text: string) => ({
  id: `s${i + 1}`,
  kind: i === 0 ? "opening" : i === last ? "closing" : "point",
  role: i === 0 ? "hook" : i === last ? "close" : "how",
  title: `Part ${i + 1}`,
  text,
  slide_hint: null,
  delivery: { pace: "normal", cue: "Steady." },
});
const texts = [
  "Roll call takes *five minutes* in every class we teach. // That time is lost.",
  `The teacher shows a *QR code* on the screen. ${filler(20)}.`,
  `We tested it with *60 students* in one class. ${filler(20)}.`,
  `It cut errors by *80 percent* in that test. ${filler(20)}.`,
  `The app marks attendance by itself right away. ${filler(18)}.`,
  "Attendance in one minute, with no proxies at all. // Thank you.",
];
const modelTalk = { title: "QR attendance", language: "en", target_seconds: 60, segments: texts.map((t, i) => part(i, texts.length - 1, t)), questions: [], flags: [] };

let db: EnnamDatabase | undefined;
let dataDir: string | undefined;
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const [key, value] of Object.entries(ENV)) { saved[key] = process.env[key]; process.env[key] = value; }
});

afterEach(() => {
  vi.restoreAllMocks();
  for (const key of Object.keys(ENV)) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  db?.close();
  db = undefined;
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
  dataDir = undefined;
});

describe("POST /generate (K3)", () => {
  it("drafts with the profile, checks the talk, and stores the profile and the brief's details", async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-generate-"));
    db = openDatabase(dataDir);
    const server = createApp(db, dataDir).listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/sessions`;

    const realFetch = globalThis.fetch;
    const providerBodies: { messages: { role: string; content: string }[] }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      if (!String(url).startsWith(PROVIDER)) return realFetch(url, init);
      providerBodies.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(modelTalk) } }] }), { status: 200 });
    });

    const headers = { "X-Client-Id": "generate-browser", "Content-Type": "application/json" };
    const session = await (await fetch(base, { method: "POST", headers, body: JSON.stringify({ title: "QR talk" }) })).json() as { id: string };
    const response = await fetch(`${base}/${session.id}/generate`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        transcript: BRIEF,
        target_seconds: 60,
        profile: { talk_type: "project_review", audience: "professors" },
        key_terms: ["QR code", "60 students"],
        language: "ta",
      }),
    });

    expect(response.status).toBe(201);
    const body = await response.json() as { flow: { key_terms: string[]; flags: { segment_id: string; note: string }[] }; checks: Record<string, unknown> };
    expect(body.checks).toMatchObject({ target_words: 130, missing_terms: [], unverified_numbers: ["80 percent"] });
    expect(body.flow.key_terms).toEqual(["QR code", "60 students"]);
    expect(body.flow.flags).toContainEqual(expect.objectContaining({ segment_id: "s4", note: "Check this number: I couldn't find 80 percent in what you told me." }));

    const system = providerBodies[0]!.messages[0]!.content;
    expect(system).toContain("- Type: Project review");
    expect(system).not.toContain("professors");
    expect(JSON.parse(providerBodies[0]!.messages[1]!.content)).toMatchObject({ profile: { audience: "professors" }, must_say: ["QR code", "60 students"] });

    const detail = await (await fetch(`${base}/${session.id}`, { headers })).json() as {
      session: { target_seconds: number };
      profile: { talk_type: string; jargon: string; target_seconds: number };
      messages: { kind: string; meta_json: string }[];
    };
    expect(detail.profile).toMatchObject({ talk_type: "project_review", jargon: "technical", target_seconds: 60 });
    expect(detail.session.target_seconds).toBe(60);
    const meta = JSON.parse(detail.messages.find((m) => m.kind === "transcript")!.meta_json);
    expect(meta).toMatchObject({ language: "ta", key_terms: ["QR code", "60 students"], answers: [] });

    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  });

  it("rejects more than 12 must-say terms", async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-generate-"));
    db = openDatabase(dataDir);
    const server = createApp(db, dataDir).listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/sessions`;
    const headers = { "X-Client-Id": "generate-browser-2", "Content-Type": "application/json" };
    const session = await (await fetch(base, { method: "POST", headers, body: JSON.stringify({}) })).json() as { id: string };

    const response = await fetch(`${base}/${session.id}/generate`, {
      method: "POST",
      headers,
      body: JSON.stringify({ transcript: BRIEF, key_terms: Array.from({ length: 13 }, (_, i) => `term ${i}`) }),
    });
    expect(response.status).toBe(400);
    expect((await response.json() as { error: { code: string } }).error.code).toBe("VALIDATION_ERROR");

    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  });
});
