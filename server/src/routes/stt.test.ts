import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import { createSttRouter } from "./stt.js";

const configKeys = ["LLM_API_KEY", "LLM_PROVIDER", "LLM_BASE_URL", "LLM_MODEL", "STT_MODEL"] as const;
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
    await new Promise<void>((resolve, reject) => {
      server!.close((error) => error ? reject(error) : resolve());
    });
    server = undefined;
  }
});

async function postAudio(language = "ta"): Promise<Response> {
  const app = express();
  app.use("/api/stt", createSttRouter());
  server = app.listen(0);
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const address = server.address() as AddressInfo;
  const form = new FormData();
  form.append("audio", new Blob(["audio"], { type: "audio/webm" }), "recording.webm");
  form.append("language", language);
  return fetch(`http://127.0.0.1:${address.port}/api/stt/groq`, {
    method: "POST",
    headers: { "X-Client-Id": crypto.randomUUID() },
    body: form,
  });
}

describe("Groq speech transcription route", () => {
  it("returns KEY_NOT_SET without contacting a provider", async () => {
    delete process.env.LLM_API_KEY;
    let providerCalled = false;
    globalThis.fetch = async (input, init) => {
      if (String(input).startsWith("https://api.groq.com/")) providerCalled = true;
      return originalFetch(input, init);
    };

    const response = await postAudio();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: { code: "KEY_NOT_SET", message: "No AI key is set." },
    });
    expect(providerCalled).toBe(false);
  });

  it("sends audio to the configured endpoint and returns its transcript", async () => {
    process.env.LLM_API_KEY = "test-key";
    process.env.LLM_PROVIDER = "openai-compatible";
    process.env.LLM_BASE_URL = "https://api.groq.com/openai/v1/";
    process.env.STT_MODEL = "whisper-large-v3-turbo";
    let providerRequest: RequestInit | undefined;

    globalThis.fetch = async (input, init) => {
      if (String(input).startsWith("https://api.groq.com/")) {
        providerRequest = init;
        return Response.json({ text: "வணக்கம், this is my project" });
      }
      return originalFetch(input, init);
    };

    const response = await postAudio();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: "வணக்கம், this is my project" });
    expect(providerRequest?.headers).toEqual({ Authorization: "Bearer test-key" });
    expect(providerRequest?.body).toBeInstanceOf(FormData);
    if (providerRequest?.body instanceof FormData) {
      expect(providerRequest.body.get("model")).toBe("whisper-large-v3-turbo");
      expect(providerRequest.body.get("language")).toBe("ta");
    }
  });

  it("rejects an empty transcript returned by the provider", async () => {
    process.env.LLM_API_KEY = "test-key";
    process.env.LLM_PROVIDER = "openai-compatible";
    process.env.LLM_BASE_URL = "https://api.groq.com/openai/v1";
    process.env.STT_MODEL = "whisper-large-v3-turbo";

    globalThis.fetch = async (input, init) => {
      if (String(input).startsWith("https://api.groq.com/")) {
        return Response.json({ text: " " });
      }
      return originalFetch(input, init);
    };

    const response = await postAudio();
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error: { code: "STT_FAILED", message: "Groq returned an empty or invalid transcription." },
    });
  });

  it("forwards the selected English transcription language", async () => {
    process.env.LLM_API_KEY = "test-key";
    process.env.LLM_PROVIDER = "openai-compatible";
    process.env.LLM_BASE_URL = "https://api.groq.com/openai/v1";
    process.env.STT_MODEL = "whisper-large-v3-turbo";
    let providerRequest: RequestInit | undefined;

    globalThis.fetch = async (input, init) => {
      if (String(input).startsWith("https://api.groq.com/")) {
        providerRequest = init;
        return Response.json({ text: "Hello" });
      }
      return originalFetch(input, init);
    };

    const response = await postAudio("en");
    expect(response.status).toBe(200);
    expect(providerRequest?.body).toBeInstanceOf(FormData);
    if (providerRequest?.body instanceof FormData) {
      expect(providerRequest.body.get("language")).toBe("en");
    }
  });

  it("rejects unsupported transcription languages", async () => {
    const response = await postAudio("tanglish");
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: { code: "VALIDATION_ERROR", message: "Choose Tamil/Tanglish or English for transcription." },
    });
  });
});
