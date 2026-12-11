import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { openDatabase, type EnnamDatabase } from "../db/index.js";
import { seedDemoSessions } from "../seed/demoSessions.js";
import { mayRename } from "./understand.js";

const PROVIDER = "https://llm.test/v1";
const ENV = { LLM_PROVIDER: "openai-compatible", LLM_API_KEY: "test-key", LLM_MODEL: "test-model", LLM_BASE_URL: PROVIDER };
const BRIEF = "Final review ku oru one and half minute talk venum, professors munnadi. Namma QR attendance app pathi. Flutter la build panninom.";
const ANSWER = {
  summary: "You want a 90-second project review for professors about your QR attendance app.",
  title: "QR attendance app: final review",
  profile: { talk_type: "project_review", audience: "professors", speaker_role: "student", field: "computer science", level: "intermediate", jargon: "technical", target_seconds: 90, hook_style: "auto" },
  key_terms: ["QR attendance", "Flutter", "Kubernetes"],
  questions: [{ id: "q1", text: "How much time did it save per class?", why: "A result makes it land." }],
};

let db: EnnamDatabase;
let dataDir: string;
let server: Server;
let base: string;
let modelAnswer: unknown = ANSWER;
const saved: Record<string, string | undefined> = {};
const headers = { "X-Client-Id": "understand-browser", "Content-Type": "application/json" };

beforeEach(async () => {
  for (const [key, value] of Object.entries(ENV)) { saved[key] = process.env[key]; process.env[key] = value; }
  modelAnswer = ANSWER;
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-understand-"));
  db = openDatabase(dataDir);
  seedDemoSessions(db, dataDir);
  server = createApp(db, dataDir).listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/sessions`;
  const realFetch = globalThis.fetch;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    if (!String(url).startsWith(PROVIDER)) return realFetch(url, init);
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(modelAnswer) } }] }), { status: 200 });
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  for (const key of Object.keys(ENV)) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  db.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

async function talkWithBrief(title?: string, brief = BRIEF): Promise<string> {
  const session = await (await fetch(base, { method: "POST", headers, body: JSON.stringify(title ? { title } : {}) })).json() as { id: string };
  await fetch(`${base}/${session.id}/messages`, { method: "POST", headers, body: JSON.stringify({ role: "user", kind: "transcript", content: brief }) });
  return session.id;
}

type Detail = {
  session: { title: string };
  profile: { talk_type: string; target_seconds: number } | null;
  understanding: { summary: string; title: string; key_terms: string[]; questions: { id: string }[]; answers: Record<string, string>; skipped: string[]; current: boolean } | null;
};
const detail = async (id: string): Promise<Detail> => (await fetch(`${base}/${id}`, { headers })).json() as Promise<Detail>;
const understand = (id: string): Promise<Response> => fetch(`${base}/${id}/understand`, { method: "POST", headers });

describe("POST /understand (K2)", () => {
  it("reads the saved brief, names an untitled talk, saves the profile, and keeps it all for a reload", async () => {
    const id = await talkWithBrief();
    const response = await understand(id);
    expect(response.status).toBe(200);
    const body = await response.json() as { title: string; title_applied: boolean; key_terms: string[]; questions: unknown[] };
    expect(body).toMatchObject({ title: "QR attendance app: final review", title_applied: true, key_terms: ["QR attendance", "Flutter"] });

    const after = await detail(id);
    expect(after.session.title).toBe("QR attendance app: final review");
    expect(after.profile).toMatchObject({ talk_type: "project_review", target_seconds: 90 });
    expect(after.understanding).toMatchObject({ summary: ANSWER.summary, key_terms: ["QR attendance", "Flutter"], answers: {}, skipped: [], current: true });
    expect(after.understanding?.questions.map((q) => q.id)).toEqual(["q1"]);
  });

  it("keeps a title the speaker typed, and offers Ennam's", async () => {
    const id = await talkWithBrief("My review");
    const body = await (await understand(id)).json() as { title: string; title_applied: boolean };
    expect(body.title_applied).toBe(false);
    const after = await detail(id);
    expect(after.session.title).toBe("My review");
    expect(after.understanding?.title).toBe("QR attendance app: final review");
  });

  it("renames again while the talk still has Ennam's name, and says when the brief has changed", async () => {
    const id = await talkWithBrief();
    await understand(id);
    modelAnswer = { ...ANSWER, title: "QR attendance in one minute" };
    await fetch(`${base}/${id}/messages`, { method: "POST", headers, body: JSON.stringify({ role: "user", kind: "transcript", content: `${BRIEF} One minute la mudiyum.` }) });
    expect((await detail(id)).understanding?.current).toBe(false);
    expect((await (await understand(id)).json() as { title_applied: boolean }).title_applied).toBe(true);
    expect((await detail(id)).session.title).toBe("QR attendance in one minute");
  });

  it("says the files changed when one is added or removed after Ennam read, and is current again after it reads them", async () => {
    const id = await talkWithBrief();
    await understand(id);
    const changed = async () => (await detail(id)).understanding as { current: boolean; changed?: string | null } | null;
    expect(await changed()).toMatchObject({ current: true, changed: null });

    const added = await (await fetch(`${base}/${id}/materials`, { method: "POST", headers, body: JSON.stringify({ name: "notes.txt", kind: "txt", text: "We tested it with 60 students in one class." }) })).json() as { material: { id: string } };
    expect(await changed()).toMatchObject({ current: false, changed: "files" });
    await understand(id);
    expect(await changed()).toMatchObject({ current: true, changed: null });

    await fetch(`${base}/${id}/materials/${added.material.id}`, { method: "DELETE", headers });
    expect(await changed()).toMatchObject({ current: false, changed: "files" });
  });

  it("names a talk the speaker didn't name, a copy included, without asking; keeps a title the speaker set", async () => {
    // Its own browser, so its reads don't count against the other tests' rate limit.
    const mine = { ...headers, "X-Client-Id": "understand-titles" };
    const title = async (talk: string) => ((await (await fetch(`${base}/${talk}`, { headers: mine })).json()) as Detail).session.title;
    const read = async (talk: string) => ((await (await fetch(`${base}/${talk}/understand`, { method: "POST", headers: mine })).json()) as { title_applied: boolean }).title_applied;
    const { id } = await (await fetch(base, { method: "POST", headers: mine, body: "{}" })).json() as { id: string };
    await fetch(`${base}/${id}/messages`, { method: "POST", headers: mine, body: JSON.stringify({ role: "user", kind: "transcript", content: BRIEF }) });
    await read(id);
    expect(await title(id)).toBe("QR attendance app: final review");

    const copy = await (await fetch(`${base}/${id}/duplicate`, { method: "POST", headers: mine })).json() as { id: string };
    modelAnswer = { ...ANSWER, title: "QR attendance in one minute" };
    expect(await read(copy.id)).toBe(true);
    expect(await title(copy.id)).toBe("QR attendance in one minute");

    await fetch(`${base}/${copy.id}`, { method: "PATCH", headers: mine, body: JSON.stringify({ title: "My own name" }) });
    modelAnswer = { ...ANSWER, title: "Something else" };
    expect(await read(copy.id)).toBe(false);
    expect(await title(copy.id)).toBe("My own name");
  });

  it("saves answers and skips for the questions asked, and nothing else", async () => {
    const id = await talkWithBrief();
    await understand(id);
    const put = await fetch(`${base}/${id}/understanding/answers`, {
      method: "PUT", headers, body: JSON.stringify({ answers: { q1: "About ten minutes", q3: "not asked" }, skipped: ["q2"] }),
    });
    expect(put.status).toBe(200);
    expect((await detail(id)).understanding).toMatchObject({ answers: { q1: "About ten minutes" }, skipped: [] });
    const bad = await fetch(`${base}/${id}/understanding/answers`, { method: "PUT", headers, body: JSON.stringify({ answers: { q9: "x" }, skipped: [] }) });
    expect(bad.status).toBe(400);
  });

  it("asks for a brief first, refuses demos, and says KEY_NOT_SET with no key", async () => {
    const empty = await (await fetch(base, { method: "POST", headers, body: "{}" })).json() as { id: string };
    expect((await understand(empty.id)).status).toBe(409);
    const demos = await (await fetch(base, { headers })).json() as { id: string; is_demo: number }[];
    expect((await understand(demos.find((d) => d.is_demo === 1)!.id)).status).toBe(403);

    delete process.env.LLM_API_KEY;
    const id = await talkWithBrief();
    const keyless = await understand(id);
    expect(keyless.status).toBe(503);
    expect((await keyless.json() as { error: { code: string } }).error.code).toBe("KEY_NOT_SET");
  });

  it("gives LLM_BAD_OUTPUT after one retry, and changes nothing", async () => {
    modelAnswer = { nothing: "useful" };
    const id = await talkWithBrief();
    const response = await understand(id);
    expect(response.status).toBe(502);
    const after = await detail(id);
    expect(after.session.title).toBe("Untitled talk");
    expect(after.understanding).toBeNull();
  });
});

describe("mayRename", () => {
  it("renames an untitled talk or Ennam's own title, never the speaker's", () => {
    expect(mayRename("Untitled talk", null)).toBe(true);
    expect(mayRename("QR app", "QR app")).toBe(true);
    expect(mayRename("My review", "QR app")).toBe(false);
    expect(mayRename("My review", null)).toBe(false);
  });
  it("renames any title the speaker didn't set", () => {
    expect(mayRename("QR app (copy)", "QR app", false)).toBe(true);
    expect(mayRename("My review", null, false)).toBe(true);
  });
});
