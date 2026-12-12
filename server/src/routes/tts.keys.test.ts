import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { forgetResting } from "../tts/gemini.js";
import { createTtsRouter, forgetClips } from "./tts.js";

// Plan 2 (12 Dec): each use of the model voice spends its own Gemini keys first, then the shared ones.
const VARS = ["GEMINI_API_KEY", "GEMINI_API_KEY_2", "GEMINI_API_KEY_3", "GEMINI_KEYS_MODEL", "GEMINI_KEYS_MISSED", "GEMINI_KEYS_TALK", "GEMINI_KEYS_PART", "GEMINI_API_URL"] as const;
const saved = new Map(VARS.map((name) => [name, process.env[name]]));
const originalFetch = globalThis.fetch;
let server: ReturnType<express.Express["listen"]> | undefined;
let used: string[] = [];
let limitedKeys = new Set<string>();

function wav(): Buffer {
  const samples = 12000;
  const b = Buffer.alloc(44 + samples * 2);
  b.write("RIFF", 0, "ascii");
  b.writeUInt32LE(36 + samples * 2, 4);
  b.write("WAVE", 8, "ascii");
  return b;
}

beforeEach(() => {
  for (const name of VARS) delete process.env[name];
  forgetClips();
  forgetResting();
  used = [];
  limitedKeys = new Set();
  globalThis.fetch = async (input, init) => {
    if (!String(input).startsWith("https://generativelanguage.googleapis.com/")) return originalFetch(input, init);
    const key = new Headers(init?.headers).get("x-goog-api-key") ?? "";
    used.push(key);
    if (limitedKeys.has(key)) return new Response('{"error":{"message":"Quota exceeded: GenerateRequestsPerMinutePerProjectPerModel"}}', { status: 429 });
    return Response.json({ steps: [{ content: [{ type: "audio", data: wav().toString("base64") }] }] });
  };
});

afterEach(async () => {
  for (const name of VARS) {
    const value = saved.get(name);
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  globalThis.fetch = originalFetch;
  forgetResting();
  if (server) {
    await new Promise<void>((resolve, reject) => server!.close((error) => (error ? reject(error) : resolve())));
    server = undefined;
  }
});

async function postLine(body: unknown): Promise<Response> {
  if (!server) {
    const app = express();
    app.use(express.json());
    app.use("/api/tts", createTtsRouter());
    server = app.listen(0);
    await new Promise<void>((resolve) => server!.once("listening", resolve));
  }
  const { port } = server.address() as AddressInfo;
  return fetch(`http://127.0.0.1:${port}/api/tts/line`, {
    method: "POST",
    headers: { "X-Client-Id": crypto.randomUUID(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("a Gemini key list for each use of the model voice", () => {
  it("each use reads with its own keys, and says which one answered", async () => {
    process.env.GEMINI_API_KEY = "shared-a";
    process.env.GEMINI_KEYS_MISSED = "missed-a, missed-b";
    process.env.GEMINI_KEYS_TALK = "talk-a";
    const missed = await postLine({ text: "Every class starts with roll call.", use: "missed" });
    expect(missed.status).toBe(200);
    expect(missed.headers.get("x-voice-key")).toBe("missed 1");
    const talk = await postLine({ text: "That is PROXY ATTENDANCE.", use: "talk" });
    expect(talk.headers.get("x-voice-key")).toBe("talk 1");
    expect(used).toEqual(["missed-a", "talk-a"]);
  });

  it("a use whose keys are all limited borrows the shared keys, never another use's", async () => {
    process.env.GEMINI_API_KEY = "shared-a";
    process.env.GEMINI_KEYS_MODEL = "model-a,model-b";
    process.env.GEMINI_KEYS_PART = "part-a";
    limitedKeys = new Set(["model-a", "model-b"]);
    const res = await postLine({ text: "We tested it with 60 STUDENTS.", use: "model" });
    expect(res.status).toBe(200);
    expect(res.headers.get("x-voice-key")).toBe("shared 1");
    expect(used).toEqual(["model-a", "model-b", "shared-a"]);
  });

  it("a limited key rests: the next line starts with the use's next key", async () => {
    process.env.GEMINI_KEYS_PART = "part-a,part-b";
    limitedKeys = new Set(["part-a"]);
    await postLine({ text: "Roll call wastes time.", use: "part" });
    used = [];
    const next = await postLine({ text: "The register is still wrong.", use: "part" });
    expect(next.headers.get("x-voice-key")).toBe("part 2");
    expect(used).toEqual(["part-b"]);
  });

  it("without a use, the report's model line is meant, as before", async () => {
    process.env.GEMINI_API_KEY = "shared-a";
    process.env.GEMINI_KEYS_MODEL = "model-a";
    const res = await postLine({ text: "Good morning." });
    expect(res.headers.get("x-voice-key")).toBe("model 1");
  });

  it("a use with no keys of its own and no shared key says the key isn't set", async () => {
    process.env.GEMINI_KEYS_TALK = "talk-a";
    const res = await postLine({ text: "Good morning.", use: "missed" });
    expect(res.status).toBe(503);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("KEY_NOT_SET");
  });

  it("an unknown use is refused", async () => {
    process.env.GEMINI_API_KEY = "shared-a";
    const res = await postLine({ text: "Good morning.", use: "everything" });
    expect(res.status).toBe(400);
    expect(used).toEqual([]);
  });
});
