import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import { createSttRouter } from "./stt.js";

const configKeys = ["DEEPGRAM_API_KEY", "DEEPGRAM_API_URL", "DEEPGRAM_MODEL", "DEEPGRAM_LANGUAGE"] as const;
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
  process.env.DEEPGRAM_API_KEY = "test-key";
};

async function postToken(): Promise<Response> {
  const app = express();
  app.use("/api/stt", createSttRouter());
  server = app.listen(0);
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  return fetch(`http://127.0.0.1:${port}/api/stt/deepgram/token`, { method: "POST", headers: { "X-Client-Id": crypto.randomUUID() } });
}

const codeOf = async (response: Response): Promise<string> => ((await response.json()) as { error: { code: string } }).error.code;

describe("Deepgram listening token", () => {
  it("returns KEY_NOT_SET with no key", async () => {
    for (const key of configKeys) delete process.env[key];
    const response = await postToken();
    expect(response.status).toBe(503);
    expect(await codeOf(response)).toBe("KEY_NOT_SET");
  });

  it("asks Deepgram for a token with the key, and hands back the token and the listening settings", async () => {
    configure();
    let auth = "";
    let url = "";
    globalThis.fetch = async (input, init) => {
      if (String(input).startsWith("https://api.deepgram.com/")) {
        url = String(input);
        auth = new Headers(init?.headers).get("Authorization") ?? "";
        return Response.json({ access_token: "jwt-123", expires_in: 30 });
      }
      return originalFetch(input, init);
    };
    const response = await postToken();
    expect(response.status).toBe(200);
    expect(url).toBe("https://api.deepgram.com/v1/auth/grant");
    expect(auth).toBe("Token test-key");
    expect(await response.json()).toEqual({
      token: "jwt-123",
      expiresIn: 30,
      listenUrl: "wss://api.deepgram.com/v1/listen",
      model: "nova-3",
      language: "en-IN",
    });
  });

  it("reports a refused key as STT_FAILED, without the key", async () => {
    configure();
    globalThis.fetch = async (input, init) =>
      String(input).startsWith("https://api.deepgram.com/") ? new Response("no", { status: 401 }) : originalFetch(input, init);
    const response = await postToken();
    expect(response.status).toBe(502);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("STT_FAILED");
    expect(body.error.message).not.toContain("test-key");
  });

  it("says when the key can't create tokens (a key below the Member role)", async () => {
    configure();
    globalThis.fetch = async (input, init) =>
      String(input).startsWith("https://api.deepgram.com/") ? Response.json({ err_code: "FORBIDDEN" }, { status: 403 }) : originalFetch(input, init);
    const response = await postToken();
    expect(response.status).toBe(502);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("STT_FAILED");
    expect(body.error.message).toContain("Member role");
  });
});

async function postRecording(terms = '["QR code","MongoDB"]', type = "audio/wav"): Promise<Response> {
  const app = express();
  app.use("/api/stt", createSttRouter());
  server = app.listen(0);
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  const form = new FormData();
  form.append("audio", new Blob(["RIFF"], { type }), "run.wav");
  form.append("terms", terms);
  return fetch(`http://127.0.0.1:${port}/api/stt/deepgram/transcribe`, { method: "POST", headers: { "X-Client-Id": crypto.randomUUID() }, body: form });
}

describe("the careful pass on a run's recording", () => {
  it("returns KEY_NOT_SET with no key", async () => {
    for (const key of configKeys) delete process.env[key];
    const response = await postRecording();
    expect(response.status).toBe(503);
    expect(await codeOf(response)).toBe("KEY_NOT_SET");
  });

  it("sends the WAV with the talk's words as key terms, and hands back each word with its time", async () => {
    configure();
    let url = "";
    let type = "";
    globalThis.fetch = async (input, init) => {
      if (String(input).startsWith("https://api.deepgram.com/")) {
        url = String(input);
        type = new Headers(init?.headers).get("Content-Type") ?? "";
        return Response.json({ results: { channels: [{ alternatives: [{ transcript: "stored in mongodb", words: [
          { word: "stored", start: 1.2, end: 1.5, confidence: 0.9 },
          { word: "mongodb", start: 1.62, end: 2.1, confidence: 0.8 },
        ] }] }] } });
      }
      return originalFetch(input, init);
    };
    const response = await postRecording();
    expect(response.status).toBe(200);
    const sent = new URL(url);
    expect(sent.pathname).toBe("/v1/listen");
    expect(sent.searchParams.get("model")).toBe("nova-3");
    expect(sent.searchParams.getAll("keyterm")).toEqual(["QR code", "MongoDB"]);
    expect(type).toBe("audio/wav");
    expect(await response.json()).toEqual({ words: [{ word: "stored", startMs: 1200, endMs: 1500 }, { word: "mongodb", startMs: 1620, endMs: 2100 }] });
  });

  it("rejects more than 100 terms, and anything but WAV", async () => {
    configure();
    const many = JSON.stringify(Array.from({ length: 101 }, (_, i) => `term${i}`));
    expect((await postRecording(many)).status).toBe(400);
    await new Promise<void>((resolve, reject) => server!.close((error) => (error ? reject(error) : resolve())));
    server = undefined;
    expect((await postRecording(undefined, "audio/webm")).status).toBe(415);
  });
});

