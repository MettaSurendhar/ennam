import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import { TANGLISH_PROMPT, whisperRequest } from "../stt/groq.js";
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
  if (server) await new Promise<void>((resolve, reject) => server!.close((error) => (error ? reject(error) : resolve())));
  server = undefined;
});

// Changed 12 Dec, with the developer's go-ahead: left to detect the language, Whisper wrote a Tanglish brief
// as garbled Tamil script. "auto" now asks for what "Tamil or Tanglish" asks for.
describe("a brief in Tamil, Tanglish or English (auto)", () => {
  it("asks Whisper for English letters with the Tanglish style prompt", () => {
    expect(whisperRequest("auto")).toEqual(whisperRequest("ta-Latn"));
    expect(whisperRequest("auto")).toEqual({ language: "en", prompt: TANGLISH_PROMPT });
  });

  it("sends the recording to Groq as Tanglish, never leaving Whisper to guess", async () => {
    Object.assign(process.env, { LLM_API_KEY: "test-key", LLM_PROVIDER: "openai-compatible", LLM_BASE_URL: "https://api.groq.com/openai/v1", STT_MODEL: "whisper-large-v3-turbo" });
    let sent: FormData | undefined;
    globalThis.fetch = async (input, init) => {
      if (!String(input).startsWith("https://api.groq.com/")) return originalFetch(input, init);
      sent = init?.body as FormData;
      return Response.json({ text: "Namma app la QR code scan pannuvanga." });
    };
    const app = express();
    app.use("/api/stt", createSttRouter());
    server = app.listen(0);
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const form = new FormData();
    form.append("audio", new Blob(["audio"], { type: "audio/webm" }), "recording.webm");
    form.append("language", "auto");
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/stt/groq`, {
      method: "POST", headers: { "X-Client-Id": crypto.randomUUID() }, body: form,
    });

    expect(response.status).toBe(200);
    expect(sent?.get("language")).toBe("en");
    expect(sent?.get("prompt")).toBe(TANGLISH_PROMPT);
    expect(sent?.get("model")).toBe("whisper-large-v3-turbo");
  });
});
