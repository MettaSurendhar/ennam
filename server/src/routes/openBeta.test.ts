import fs from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { openDatabase, type EnnamDatabase } from "../db/index.js";
import { seedDemoSessions } from "../seed/demoSessions.js";
import { today } from "../lib/dailyLimits.js";

// The open beta: talks that survive a wiped server, your own script with no AI, the free limits, and the
// always-on front page calling this API from another address.

const ENV = {
  LLM_PROVIDER: "openai-compatible", LLM_API_KEY: "test-key", LLM_MODEL: "test-model", LLM_BASE_URL: "https://llm.test/v1",
  LLM_FIX_API_KEY: "", LLM_FALLBACK_API_KEY: "", FREE_DRAFTS_PER_DAY: "", FREE_CHANGES_PER_DAY: "", WEB_ORIGINS: "", FRONT_PAGE: "",
};
const SCRIPT = "Good morning, everyone. How many of you lost time to roll call today?\n\nOur app marks attendance with a QR code. We tested it with 60 students.\n\nThank you for listening. Please try it.";

const saved: Record<string, string | undefined> = {};
type Place = { db: EnnamDatabase; dir: string; server: Server; api: string };
const places: Place[] = [];

async function open(): Promise<Place> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-beta-"));
  const db = openDatabase(dir);
  seedDemoSessions(db, dir);
  const server = createApp(db, dir).listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const place = { db, dir, server, api: `http://127.0.0.1:${(server.address() as AddressInfo).port}/api` };
  places.push(place);
  return place;
}

const call = (place: Place, method: string, url: string, body?: unknown, client = "browser-one"): Promise<Response> =>
  fetch(`${place.api}${url}`, { method, headers: { "X-Client-Id": client, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async <T = Record<string, any>>(response: Promise<Response>): Promise<T> => (await response).json() as Promise<T>;

beforeEach(() => {
  for (const [key, value] of Object.entries(ENV)) { saved[key] = process.env[key]; process.env[key] = value; }
});
afterEach(async () => {
  vi.restoreAllMocks();
  for (const { db, dir, server } of places.splice(0)) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
  for (const key of Object.keys(ENV)) if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
});

/** Answers the app's calls to the AI, and lets calls to our own server through. */
function ai(answer: () => Response): { calls: () => number } {
  const real = globalThis.fetch;
  let calls = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    if (!String(input).startsWith(ENV.LLM_BASE_URL)) return real(input, init);
    calls += 1;
    return Promise.resolve(answer());
  });
  return { calls: () => calls };
}
const filler = (n: number): string => Array.from({ length: n }, (_, i) => ["and", "then", "it", "works"][i % 4]).join(" ");
const texts = [
  "Roll call takes *five minutes* in every class we teach. // That time is lost.",
  `The teacher shows a *QR code* on the screen. ${filler(20)}.`,
  `We tested it with *60 students* in one class. ${filler(20)}.`,
  `It cut errors by *80 percent* in that test. ${filler(20)}.`,
  `The app marks attendance by itself right away. ${filler(18)}.`,
  "Attendance in one minute, with no proxies at all. // Thank you.",
];
const aiTalk = {
  title: "QR attendance", language: "en", target_seconds: 60, questions: [], flags: [],
  segments: texts.map((text, i) => ({
    id: `s${i + 1}`, kind: i === 0 ? "opening" : i === 5 ? "closing" : "point", role: i === 0 ? "hook" : i === 5 ? "close" : "how",
    title: `Part ${i + 1}`, text, slide_hint: null, delivery: { pace: "normal", cue: "Steady." },
  })),
};
const aiOk = (): Response => Response.json({ choices: [{ message: { content: JSON.stringify(aiTalk) } }] });
const brief = "Namma project QR code attendance app. Roll call ku anju nimisham waste aagudhu. Sixty students vechu test pannom.";
const drafts = (place: Place, id: string, client?: string): Promise<Response> => call(place, "POST", `/sessions/${id}/generate`, { transcript: brief, target_seconds: 60 }, client);

describe("Paste my script", () => {
  it("makes a talk of your own words with no AI key, ready to rehearse", async () => {
    process.env.LLM_API_KEY = "";
    const place = await open();
    const made = await call(place, "POST", "/sessions/script", { text: SCRIPT, title: "Roll call" });
    expect(made.status).toBe(201);
    const session = await made.json() as { id: string; title: string; target_seconds: number };
    expect(session).toMatchObject({ title: "Roll call", target_seconds: 60 });
    const detail = await json(call(place, "GET", `/sessions/${session.id}`));
    expect(detail.latest_flow.flow.segments).toHaveLength(3);
    expect(detail.messages.find((m: { kind: string }) => m.kind === "transcript").content).toBe(SCRIPT);
    expect((await call(place, "GET", `/sessions/${session.id}`, undefined, "someone-else")).status).toBe(404);
  });

  it("refuses a script that's too short, and makes no talk", async () => {
    const place = await open();
    const refused = await call(place, "POST", "/sessions/script", { text: "Hello." });
    expect(refused.status).toBe(400);
    expect((await json<unknown[]>(call(place, "GET", "/sessions"))).length).toBe(1); // the sample only
  });
});

describe("Your talk", () => {
  const PARTS = [
    { title: "Hook", text: "Good morning, everyone. How many of you lost time to roll call today?" },
    { title: "The app", text: "Our app marks attendance with a QR code. We tested it with 60 students." },
    { title: "Closing", text: "Thank you for listening. Please try it." },
  ];

  it("makes a talk from named parts with no AI key, and keeps the names", async () => {
    process.env.LLM_API_KEY = "";
    const place = await open();
    const made = await call(place, "POST", "/sessions/script", { parts: PARTS, title: "Roll call" });
    expect(made.status).toBe(201);
    const { id } = await made.json() as { id: string };
    const detail = await json(call(place, "GET", `/sessions/${id}`));
    expect(detail.latest_flow.flow.segments.map((s: { title: string }) => s.title)).toEqual(["Hook", "The app", "Closing"]);
    expect(detail.messages.find((m: { kind: string }) => m.kind === "transcript").content).toBe(PARTS.map((p) => p.text).join("\n\n"));
  });

  it("wants a script or parts, not both or neither, and refuses too few parts", async () => {
    const place = await open();
    expect((await call(place, "POST", "/sessions/script", { title: "x" })).status).toBe(400);
    expect((await call(place, "POST", "/sessions/script", { text: SCRIPT, parts: PARTS })).status).toBe(400);
    const few = await call(place, "POST", "/sessions/script", { parts: PARTS.slice(0, 2) });
    expect(few.status).toBe(400);
    expect((await json(Promise.resolve(few))).error.message).toContain("an opening, at least one part and a closing");
    expect((await json<unknown[]>(call(place, "GET", "/sessions"))).length).toBe(1);
  });

  it("splits a pasted script into parts, and keeps nothing", async () => {
    const place = await open();
    const split = await json(call(place, "POST", "/sessions/script/split", { text: SCRIPT }));
    expect(split.parts.map((p: { title: string }) => p.title)).toEqual(["Opening", "Part 1", "Closing"]);
    expect((await call(place, "POST", "/sessions/script/split", { text: "Hello." })).status).toBe(400);
    expect((await json<unknown[]>(call(place, "GET", "/sessions"))).length).toBe(1);
  });
});

describe("a talk's copy", () => {
  async function talkWithRun(place: Place): Promise<string> {
    const { id } = await json<{ id: string }>(call(place, "POST", "/sessions/script", { text: SCRIPT, title: "Roll call" }));
    await call(place, "PUT", `/sessions/${id}/segments/s2`, { text: "I changed this part by hand." });
    await call(place, "POST", `/sessions/${id}/materials`, { name: "notes.txt", kind: "txt", text: "Sixty students tested it." });
    const version = (await json(call(place, "GET", `/sessions/${id}`))).latest_flow.id as string;
    const run = await call(place, "POST", `/sessions/${id}/rehearsals`, { version_id: version, wpm: 120, duration_ms: 30_000, target_ms: 30_000, per_segment: [] });
    expect(run.status).toBe(201);
    return id;
  }

  it("brings the whole talk back on a server that lost everything, under the same ids", async () => {
    const before = await open();
    const id = await talkWithRun(before);
    const { talk } = await json<{ talk: unknown }>(call(before, "GET", `/sessions/${id}/backup`));
    const [detail, versions] = [await json(call(before, "GET", `/sessions/${id}`)), await json(call(before, "GET", `/sessions/${id}/versions`))];

    const after = await open();
    expect((await call(after, "POST", "/sessions/restore", talk)).status).toBe(201);
    expect(await json(call(after, "GET", `/sessions/${id}`))).toEqual(detail);
    expect(await json(call(after, "GET", `/sessions/${id}/versions`))).toEqual(versions);
    // A second time changes nothing, and Undo still works on what came back.
    expect(await json(call(after, "POST", "/sessions/restore", talk))).toEqual({ restored: false });
    expect((await call(after, "POST", `/sessions/${id}/undo`)).status).toBe(201);
  });

  it("can't take or read someone else's talk, a sample, or a broken copy", async () => {
    const place = await open();
    const id = await talkWithRun(place);
    const { talk } = await json<{ talk: Record<string, any> }>(call(place, "GET", `/sessions/${id}/backup`));
    expect((await call(place, "GET", `/sessions/${id}/backup`, undefined, "someone-else")).status).toBe(404);
    expect((await call(place, "GET", "/sessions/demo-ennam-pitch/backup")).status).toBe(404);
    expect((await call(place, "POST", "/sessions/restore", talk, "someone-else")).status).toBe(409);
    expect((await call(place, "GET", `/sessions/${id}`, undefined, "someone-else")).status).toBe(404);
    // New talk id, but the messages' ids belong to the first talk: nothing is half added.
    const stolen = { ...talk, session: { ...talk.session, id: crypto.randomUUID() } };
    expect((await call(place, "POST", "/sessions/restore", stolen, "someone-else")).status).toBe(409);
    expect((await call(place, "GET", `/sessions/${stolen.session.id}`, undefined, "someone-else")).status).toBe(404);
    const broken = { ...talk, versions: [{ ...talk.versions[0], flow_json: "{}" }] };
    expect((await call(await open(), "POST", "/sessions/restore", broken)).status).toBe(400);
  });

  it("doesn't bring back a talk its speaker deleted", async () => {
    const place = await open();
    const id = await talkWithRun(place);
    const { talk } = await json<{ talk: unknown }>(call(place, "GET", `/sessions/${id}/backup`));
    expect((await call(place, "DELETE", `/sessions/${id}`)).status).toBe(204);
    const refused = await call(place, "POST", "/sessions/restore", talk);
    expect(refused.status).toBe(410);
    expect((await refused.json() as { error: { code: string } }).error.code).toBe("DELETED");
  });
});

describe("the free beta's limits", () => {
  const newTalk = async (place: Place, client?: string): Promise<string> => (await json<{ id: string }>(call(place, "POST", "/sessions", {}, client))).id;

  it("are off unless they're set", async () => {
    const place = await open();
    expect(await json(call(place, "GET", "/usage"))).toEqual({ drafts: null, changes: null });
  });

  it("gives each browser one draft a day, counted only when it works", async () => {
    process.env.FREE_DRAFTS_PER_DAY = "1";
    const place = await open();
    const id = await newTalk(place);
    let up = false;
    const calls = ai(() => (up ? aiOk() : Response.json({ error: { message: "down" } }, { status: 500 })));
    expect((await drafts(place, id)).status).toBe(503);
    expect((await json(call(place, "GET", "/usage"))).drafts).toEqual({ limit: 1, left: 1 });

    up = true;
    const first = await drafts(place, id);
    expect(first.status, JSON.stringify(await first.clone().json())).toBe(201);
    expect((await json(call(place, "GET", "/usage"))).drafts).toEqual({ limit: 1, left: 0 });

    const asked = calls.calls();
    const second = await drafts(place, id);
    expect(second.status).toBe(429);
    expect((await second.json() as { error: { code: string; message: string } }).error).toMatchObject({ code: "DAILY_LIMIT", message: expect.stringContaining("Paste your own script") });
    expect(calls.calls()).toBe(asked); // the AI wasn't asked
    expect((await json(call(place, "GET", "/usage", undefined, "browser-two"))).drafts).toEqual({ limit: 1, left: 1 });
    // Rehearsing your own script is never limited.
    expect((await call(place, "POST", "/sessions/script", { text: SCRIPT })).status).toBe(201);
  });

  it("starts again the next day in India", () => {
    expect(today(Date.parse("2026-12-16T18:29:00Z"))).toBe("2026-12-16");
    expect(today(Date.parse("2026-12-16T18:30:00Z"))).toBe("2026-12-17");
  });

  it("says when the free AI is used up for everyone, without the provider's own words", async () => {
    const place = await open();
    const id = await newTalk(place);
    ai(() => Response.json({ error: { message: "Rate limit reached for model `openai/gpt-oss-120b` in organization `org_secret` on tokens per day (TPD): Limit 200000, Used 199000." } }, { status: 429, headers: { "retry-after": "900" } }));
    const response = await drafts(place, id);
    const { error } = await response.json() as { error: { code: string; message: string } };
    expect(response.status).toBe(429);
    expect(error.code).toBe("FREE_AI_USED_UP");
    expect(error.message).not.toContain("org_secret");
  });

  it("still says busy for a limit that clears in a minute", async () => {
    const place = await open();
    const id = await newTalk(place);
    ai(() => Response.json({ error: { message: "Rate limit reached on tokens per minute (TPM)" } }, { status: 429 }));
    expect((await (await drafts(place, id)).json() as { error: { code: string } }).error.code).toBe("PROVIDER_BUSY");
  });
});

describe("calls from the always-on front page", () => {
  it("answers only the sites in WEB_ORIGINS", async () => {
    process.env.WEB_ORIGINS = "https://front.test, https://other.test/";
    const place = await open();
    const ask = (origin: string, method = "GET") => fetch(`${place.api}/health`, { method, headers: { Origin: origin, "Access-Control-Request-Method": "POST" } });
    const preflight = await ask("https://front.test", "OPTIONS");
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-headers")).toContain("X-Client-Id");
    expect((await ask("https://other.test")).headers.get("access-control-allow-origin")).toBe("https://other.test");
    expect((await ask("https://evil.test")).headers.get("access-control-allow-origin")).toBeNull();
  });

  it("names the front page only when it may call the API", async () => {
    const place = await open();
    const front = async (): Promise<unknown> => (await json(fetch(`${place.api}/health`))).front_page;
    expect(await front()).toBeNull();
    process.env.FRONT_PAGE = "https://front.test/";
    expect(await front()).toBeNull();
    process.env.WEB_ORIGINS = "https://front.test";
    expect(await front()).toBe("https://front.test");
  });

  it("lets no other site in by default", async () => {
    const place = await open();
    expect((await fetch(`${place.api}/health`, { headers: { Origin: "https://front.test" } })).headers.get("access-control-allow-origin")).toBeNull();
  });
});
