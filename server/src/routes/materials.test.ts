import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { openDatabase, type EnnamDatabase } from "../db/index.js";
import { seedDemoSessions } from "../seed/demoSessions.js";
import { MAX_FILE_WORDS, materialText } from "./materials.js";

const GROQ = "https://llm.test/v1";
const ENV = { LLM_PROVIDER: "openai-compatible", LLM_API_KEY: "test-key", LLM_MODEL: "openai/gpt-oss-120b", LLM_BASE_URL: GROQ };
const RESUME = "Priya S. B.Sc. Computer Science, Madurai. Internship at ShopEasy: built their inventory app in Flutter; 12 shops use it daily.";

let db: EnnamDatabase | undefined;
let dataDir: string | undefined;
let server: ReturnType<ReturnType<typeof createApp>["listen"]> | undefined;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;

beforeEach(() => {
  for (const [key, value] of Object.entries(ENV)) { saved[key] = process.env[key]; process.env[key] = value; }
});

afterEach(async () => {
  vi.restoreAllMocks();
  for (const key of Object.keys(ENV)) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
  server = undefined;
  db?.close();
  db = undefined;
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
});

async function start(): Promise<{ base: string; talk: string; headers: Record<string, string> }> {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-materials-"));
  db = openDatabase(dataDir);
  seedDemoSessions(db, dataDir);
  server = createApp(db, dataDir).listen(0);
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/sessions`;
  const headers = { "X-Client-Id": "materials-browser" };
  const created = await realFetch(base, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: "{}" });
  return { base, talk: ((await created.json()) as { id: string }).id, headers };
}

const addText = (base: string, talk: string, headers: Record<string, string>, body: unknown) =>
  realFetch(`${base}/${talk}/materials`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body) });

const upload = (base: string, talk: string, headers: Record<string, string>, name: string, bytes: Buffer | string) => {
  const form = new FormData();
  form.append("file", new Blob([typeof bytes === "string" ? bytes : new Uint8Array(bytes)]), name);
  return realFetch(`${base}/${talk}/materials`, { method: "POST", headers, body: form });
};

describe("material text", () => {
  it("strips control characters, keeps lines, counts words and caps long files", () => {
    expect(materialText("Line one\u0000 here\r\n\r\n  Line   two ")).toEqual({ text: "Line one here\nLine two", words: 5 });
    expect(materialText(Array.from({ length: MAX_FILE_WORDS + 5 }, () => "w").join(" ")).words).toBe(MAX_FILE_WORDS);
  });
});

describe("materials API (K1)", () => {
  it("adds text read in the browser, lists it in the talk, and deletes it", async () => {
    const { base, talk, headers } = await start();
    const added = await addText(base, talk, headers, { name: "priya-resume.pdf", kind: "pdf", text: RESUME });
    expect(added.status).toBe(201);
    const { material } = await added.json() as { material: { id: string; name: string; kind: string; words: number } };
    expect(material).toMatchObject({ name: "priya-resume.pdf", kind: "pdf", words: 20 });

    const detail = await (await realFetch(`${base}/${talk}`, { headers })).json() as { materials: unknown[] };
    expect(detail.materials).toEqual([{ id: material.id, name: "priya-resume.pdf", kind: "pdf", words: 20 }]);

    expect((await realFetch(`${base}/${talk}/materials/${material.id}`, { method: "DELETE", headers })).status).toBe(204);
    expect((await realFetch(`${base}/${talk}/materials/${material.id}`, { method: "DELETE", headers })).status).toBe(404);
  });

  it("reads an uploaded PPTX and DOCX on the server", async () => {
    const { base, talk, headers } = await start();
    const pptx = new JSZip();
    pptx.file("ppt/slides/slide1.xml", "<p:sld><a:p><a:r><a:t>QR attendance for 60 students</a:t></a:r></a:p></p:sld>");
    const docx = new JSZip();
    docx.file("word/document.xml", "<w:document><w:p><w:r><w:t>Built in Flutter</w:t></w:r></w:p></w:document>");

    const deck = await upload(base, talk, headers, "review.pptx", await pptx.generateAsync({ type: "nodebuffer" }));
    expect(deck.status).toBe(201);
    expect((await deck.json() as { material: { kind: string; words: number } }).material).toMatchObject({ kind: "pptx", words: 7 });
    const doc = await upload(base, talk, headers, "resume.docx", await docx.generateAsync({ type: "nodebuffer" }));
    expect((await doc.json() as { material: { kind: string } }).material.kind).toBe("docx");
  });

  it("reads an image through the vision model, as text", async () => {
    const { base, talk, headers } = await start();
    let sentModel = "";
    let sentImage = "";
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      if (!String(url).startsWith(GROQ)) return realFetch(url, init);
      const body = JSON.parse(String(init?.body)) as { model: string; messages: { content: { type: string; image_url?: { url: string } }[] }[] };
      sentModel = body.model;
      sentImage = body.messages[0]?.content.find((c) => c.type === "image_url")?.image_url?.url ?? "";
      return Response.json({ choices: [{ message: { content: "Priya S.\nFlutter developer\n12 shops" } }] });
    });
    const response = await upload(base, talk, headers, "resume.PNG", Buffer.from([137, 80, 78, 71]));
    expect(response.status).toBe(201);
    expect((await response.json() as { material: { kind: string; words: number } }).material).toMatchObject({ kind: "image", words: 6 });
    expect(sentModel).toBe("qwen/qwen3.8-27b");
    expect(sentImage.startsWith("data:image/png;base64,")).toBe(true);
  });

  it("refuses a fourth file, unknown types, empty text and demo talks", async () => {
    const { base, talk, headers } = await start();
    for (const name of ["a.txt", "b.txt", "c.txt"]) expect((await addText(base, talk, headers, { name, kind: "txt", text: "Some words here." })).status).toBe(201);
    expect((await addText(base, talk, headers, { name: "d.txt", kind: "txt", text: "More." })).status).toBe(409);

    const other = await realFetch(base, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: "{}" });
    const fresh = ((await other.json()) as { id: string }).id;
    expect((await upload(base, fresh, headers, "virus.exe", "MZ")).status).toBe(415);
    expect((await upload(base, fresh, headers, "logo.svg", "<svg/>")).status).toBe(415);
    expect((await addText(base, fresh, headers, { name: "blank.md", kind: "md", text: " \u0000 " })).status).toBe(422);
    expect((await addText(base, "demo-student-review", headers, { name: "x.txt", kind: "txt", text: "Hello there." })).status).toBe(403);
  });

  it("copies material when a talk is duplicated, and feeds it to the draft", async () => {
    const { base, talk, headers } = await start();
    await addText(base, talk, headers, { name: "priya-resume.txt", kind: "txt", text: RESUME });
    const copy = await realFetch(`${base}/${talk}/duplicate`, { method: "POST", headers });
    const copyId = ((await copy.json()) as { id: string }).id;
    const detail = await (await realFetch(`${base}/${copyId}`, { headers })).json() as { materials: { name: string }[] };
    expect(detail.materials.map((m) => m.name)).toEqual(["priya-resume.txt"]);

    let userMessage = "";
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      if (!String(url).startsWith(GROQ)) return realFetch(url, init);
      userMessage ||= (JSON.parse(String(init?.body)) as { messages: { content: string }[] }).messages[1]?.content ?? "";
      return Response.json({ choices: [{ message: { content: "{}" } }] });
    });
    await realFetch(`${base}/${copyId}/generate`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: "Tell me about yourself answer venum, from my resume.", profile: { talk_type: "interview_about_me" } }),
    });
    expect(JSON.parse(userMessage).material).toEqual([{ name: "priya-resume.txt", text: RESUME, truncated: false }]);
  });
});
