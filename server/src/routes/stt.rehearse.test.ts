import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import { createSttRouter } from "./stt.js";

const configKeys = ["LLM_API_KEY", "LLM_PROVIDER", "LLM_BASE_URL", "STT_MODEL"] as const;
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
  process.env.LLM_API_KEY = "test-key";
  process.env.LLM_PROVIDER = "openai-compatible";
  process.env.LLM_BASE_URL = "https://api.groq.com/openai/v1";
  process.env.STT_MODEL = "whisper-large-v3-turbo";
};

async function postClip(type = "audio/wav", terms?: string): Promise<Response> {
  const app = express();
  app.use("/api/stt", createSttRouter());
  server = app.listen(0);
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  const form = new FormData();
  form.append("audio", new Blob(["RIFF"], { type }), "clip.wav");
  if (terms !== undefined) form.append("terms", terms);
  return fetch(`http://127.0.0.1:${port}/api/stt/groq/rehearse`, { method: "POST", headers: { "X-Client-Id": crypto.randomUUID() }, body: form });
}

describe("rehearsal clips", () => {
  it("returns KEY_NOT_SET with no key", async () => {
    delete process.env.LLM_API_KEY;
    const response = await postClip();
    expect(response.status).toBe(503);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe("KEY_NOT_SET");
  });

  it("sends English and the must-say terms as the spelling hint", async () => {
    configure();
    let sent: FormData | undefined;
    globalThis.fetch = async (input, init) => {
      if (String(input).startsWith("https://api.groq.com/")) {
        sent = init?.body as FormData;
        return Response.json({ text: "So we built a QR code" });
      }
      return originalFetch(input, init);
    };
    const response = await postClip("audio/wav", "QR code, MongoDB");
    expect(await response.json()).toEqual({ text: "So we built a QR code" });
    expect(sent?.get("language")).toBe("en");
    expect(sent?.get("prompt")).toBe("QR code, MongoDB");
  });

  it("a silent clip comes back empty, not as an error", async () => {
    configure();
    globalThis.fetch = async (input, init) =>
      String(input).startsWith("https://api.groq.com/") ? Response.json({ text: " " }) : originalFetch(input, init);
    const response = await postClip();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: "" });
  });

  it("passes on Groq's rate limit as RATE_LIMITED, so the stage can retry", async () => {
    configure();
    globalThis.fetch = async (input, init) =>
      String(input).startsWith("https://api.groq.com/") ? new Response("{}", { status: 429 }) : originalFetch(input, init);
    const response = await postClip();
    expect(response.status).toBe(429);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe("RATE_LIMITED");
  });

  it("accepts WAV only", async () => {
    configure();
    const response = await postClip("audio/webm");
    expect(response.status).toBe(415);
  });
});
