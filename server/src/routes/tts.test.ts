import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import { forgetResting, limitMessage } from "../tts/gemini.js";
import { createTtsRouter, forgetClips, modelStyle } from "./tts.js";

const configKeys = ["GEMINI_API_KEY", "GEMINI_API_URL", "GEMINI_TTS_MODEL", "GEMINI_TTS_VOICE"] as const;
const originalConfig = new Map(configKeys.map((key) => [key, process.env[key]]));
const originalFetch = globalThis.fetch;
let server: ReturnType<express.Express["listen"]> | undefined;

afterEach(async () => {
  for (const key of configKeys) {
    const value = originalConfig.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  globalThis.fetch = originalFetch;
  if (server) {
    await new Promise<void>((resolve, reject) => server!.close((error) => (error ? reject(error) : resolve())));
    server = undefined;
  }
});

const configure = (): void => {
  for (const key of configKeys) delete process.env[key];
  process.env.GEMINI_API_KEY = "test-key";
};

/** A 0.5 s silent WAV at 24 kHz. */
function wav(): Buffer {
  const samples = 12000;
  const b = Buffer.alloc(44 + samples * 2);
  b.write("RIFF", 0, "ascii");
  b.writeUInt32LE(36 + samples * 2, 4);
  b.write("WAVE", 8, "ascii");
  return b;
}

async function postLine(body: unknown): Promise<Response> {
  const app = express();
  app.use(express.json());
  app.use("/api/tts", createTtsRouter());
  server = app.listen(0);
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  return fetch(`http://127.0.0.1:${port}/api/tts/line`, {
    method: "POST",
    headers: { "X-Client-Id": crypto.randomUUID(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const gemini = (reply: () => Response, seen?: (url: string, init?: RequestInit) => void): void => {
  globalThis.fetch = async (input, init) => {
    if (String(input).startsWith("https://generativelanguage.googleapis.com/")) {
      seen?.(String(input), init);
      return reply();
    }
    return originalFetch(input, init);
  };
};

describe("a model reading of one line", () => {
  it("returns KEY_NOT_SET with no key", async () => {
    for (const key of configKeys) delete process.env[key];
    const response = await postLine({ text: "Every class starts with FIVE MINUTES of roll call." });
    expect(response.status).toBe(503);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe("KEY_NOT_SET");
  });

  it("sends the line as the transcript, how to say it as the style, and returns the WAV", async () => {
    configure();
    let url = "";
    let sent: { model: string; input: { content: { text: string; annotations: { style: string }[] }[] }[]; generation_config: { speech_config: { voice: string }[] } } | undefined;
    let key = "";
    gemini(() => Response.json({ steps: [{ type: "model_output", content: [{ type: "audio", data: wav().toString("base64") }] }] }), (u, init) => {
      url = u;
      key = new Headers(init?.headers).get("x-goog-api-key") ?? "";
      sent = JSON.parse(String(init?.body));
    });
    const response = await postLine({ text: "Good morning. <long pause> Every class starts with FIVE MINUTES of roll call.", slow: ["the register is still wrong"] });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("audio/wav");
    expect((await response.arrayBuffer()).byteLength).toBe(wav().length);
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/interactions");
    expect(key).toBe("test-key");
    expect(sent!.model).toBe("gemini-3.8-flash-tts");
    expect(sent!.generation_config.speech_config[0]!.voice).toBe("Charon");
    const content = sent!.input[0]!.content[0]!;
    expect(content.text).toBe("Good morning. <long pause> Every class starts with FIVE MINUTES of roll call.");
    expect(content.annotations[0]!.style).toBe(modelStyle(["the register is still wrong"]));
    expect(content.annotations[0]!.style).toContain("speaking slowly on \"the register is still wrong\"");
  });

  it("refuses tags other than pauses, and audio that isn't a WAV", async () => {
    configure();
    expect((await postLine({ text: "Hello <laugh> there" })).status).toBe(400);
    await new Promise<void>((resolve, reject) => server!.close((error) => (error ? reject(error) : resolve())));
    server = undefined;
    gemini(() => Response.json({ steps: [{ content: [{ type: "audio", data: Buffer.from("not audio").toString("base64") }] }] }));
    const response = await postLine({ text: "Every class starts with roll call." });
    expect(response.status).toBe(502);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe("LLM_BAD_OUTPUT");
  });

  it("reads a line once: the same line again comes from memory, even when Gemini's limit is reached", async () => {
    configure();
    forgetClips();
    let calls = 0;
    let limited = false;
    gemini(() => {
      calls++;
      return limited ? new Response("{}", { status: 429 }) : Response.json({ steps: [{ content: [{ type: "audio", data: wav().toString("base64") }] }] });
    });
    expect((await postLine({ text: "That is PROXY ATTENDANCE." })).status).toBe(200);
    await new Promise<void>((resolve, reject) => server!.close((error) => (error ? reject(error) : resolve())));
    server = undefined;
    limited = true;
    const again = await postLine({ text: "That is PROXY ATTENDANCE." });
    expect(again.status).toBe(200);
    expect(calls).toBe(1);
    await new Promise<void>((resolve, reject) => server!.close((error) => (error ? reject(error) : resolve())));
    server = undefined;
    const other = await postLine({ text: "Roll call wastes time." });
    expect(other.status).toBe(429);
    expect(((await other.json()) as { error: { code: string } }).error.code).toBe("RATE_LIMITED");
  });

  it("says which of Gemini's limits was reached", () => {
    expect(limitMessage('{"error":{"message":"Quota exceeded for metric: generate_requests_per_model_per_day"}}')).toContain("daily limit");
    expect(limitMessage('{"error":{"message":"Quota exceeded: GenerateRequestsPerMinutePerProjectPerModel"}}')).toContain("per-minute");
    expect(limitMessage("")).toContain("Try again in a minute");
  });

  it("moves to the next key when one hits Gemini's limit, and rests the limited key", async () => {
    configure();
    forgetClips();
    forgetResting();
    const second = process.env.GEMINI_API_KEY_2;
    process.env.GEMINI_API_KEY_2 = "second-key";
    try {
      const used: string[] = [];
      gemini(() => (used[used.length - 1] === "test-key"
        ? new Response('{"error":{"message":"Quota exceeded for metric: generate_requests_per_model_per_day"}}', { status: 429 })
        : Response.json({ steps: [{ content: [{ type: "audio", data: wav().toString("base64") }] }] })),
      (_url, init) => used.push(new Headers(init?.headers).get("x-goog-api-key") ?? ""));
      expect((await postLine({ text: "We tested it with 60 STUDENTS." })).status).toBe(200);
      expect(used).toEqual(["test-key", "second-key"]);
      await new Promise<void>((resolve, reject) => server!.close((error) => (error ? reject(error) : resolve())));
      server = undefined;
      used.length = 0;
      expect((await postLine({ text: "Every student was marked." })).status).toBe(200);
      expect(used).toEqual(["second-key"]); // the limited key rests
    } finally {
      if (second === undefined) delete process.env.GEMINI_API_KEY_2;
      else process.env.GEMINI_API_KEY_2 = second;
      forgetResting();
    }
  });
});
