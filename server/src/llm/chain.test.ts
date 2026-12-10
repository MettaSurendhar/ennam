import { afterEach, describe, expect, it } from "vitest";
import { BUSY_MESSAGE, ProviderChain } from "./chain.js";
import type { LlmArgs, LlmProvider } from "./index.js";
import { BadJsonOutputError, OpenAiCompatibleProvider, ProviderHttpError } from "./openaiCompatible.js";
import { createProvider } from "./provider.js";

const args: LlmArgs = { system: "s", user: "u", schemaHint: "{}" };

class Fake implements LlmProvider {
  calls = 0;
  constructor(private readonly reply: unknown) {}
  async generateJson(): Promise<unknown> {
    this.calls += 1;
    if (this.reply instanceof Error) throw this.reply;
    return this.reply;
  }
}

describe("the fallback chain (WP2)", () => {
  it("uses the fallback when the primary's key is invalid (WP2 done-when)", async () => {
    const fallback = new Fake({ ok: true });
    const chain = new ProviderChain([new Fake(new ProviderHttpError(401, "LLM request failed with HTTP 401.")), fallback]);
    expect(await chain.generateJson(args)).toEqual({ ok: true });
    expect(fallback.calls).toBe(1);
  });

  it("gives PROVIDER_BUSY, without the provider's text, when every provider is busy", async () => {
    const chain = new ProviderChain([
      new Fake(new ProviderHttpError(429, "LLM request failed with HTTP 429. Rate limit reached in organization org_123")),
      new Fake(new ProviderHttpError("timeout", "LLM request timed out after 30000 ms.")),
    ]);
    await expect(chain.generateJson(args)).rejects.toMatchObject({ status: 503, code: "PROVIDER_BUSY", message: BUSY_MESSAGE });
  });

  it("keeps a non-busy failure when nothing was busy", async () => {
    const chain = new ProviderChain([new Fake(new ProviderHttpError(401, "LLM request failed with HTTP 401."))]);
    await expect(chain.generateJson(args)).rejects.toMatchObject({ code: "LLM_FAILED", message: "LLM request failed with HTTP 401." });
  });

  it("doesn't fall back on bad output: the caller's retry handles it", async () => {
    const fallback = new Fake({ ok: true });
    const chain = new ProviderChain([new Fake(new BadJsonOutputError()), fallback]);
    await expect(chain.generateJson(args)).rejects.toBeInstanceOf(BadJsonOutputError);
    expect(fallback.calls).toBe(0);
  });
});

describe("the provider's failures", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = originalFetch; });

  it("turns a timeout into a provider failure, not bad output", async () => {
    globalThis.fetch = async (_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    });
    const provider = new OpenAiCompatibleProvider("k", "m", "https://example.test/v1", null, "object", 1000);
    await expect(provider.generateJson(args)).rejects.toMatchObject({ httpStatus: "timeout", code: "LLM_FAILED" });
  });

  it("carries the HTTP status", async () => {
    globalThis.fetch = async () => Response.json({ error: { message: "slow down" } }, { status: 429 });
    await expect(new OpenAiCompatibleProvider("k", "m", "https://example.test/v1").generateJson(args)).rejects.toMatchObject({ httpStatus: 429 });
  });
});

describe("waiting out a short rate limit", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = originalFetch; });

  it("waits a short Retry-After once, then answers", async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return calls === 1
        ? Response.json({ error: { message: "Rate limit reached: tokens per minute" } }, { status: 429, headers: { "retry-after": "1" } })
        : Response.json({ choices: [{ message: { content: "{\"ok\":true}" } }] });
    };
    expect(await new OpenAiCompatibleProvider("k", "m", "https://example.test/v1").generateJson(args)).toEqual({ ok: true });
    expect(calls).toBe(2);
  });

  it("doesn't wait out a long limit, such as the daily one", async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return Response.json({ error: { message: "Rate limit reached: tokens per day" } }, { status: 429, headers: { "retry-after": "600" } });
    };
    await expect(new OpenAiCompatibleProvider("k", "m", "https://example.test/v1").generateJson(args)).rejects.toMatchObject({ httpStatus: 429 });
    expect(calls).toBe(1);
  });
});

describe("createProvider", () => {
  const keys = ["LLM_API_KEY", "LLM_MODEL", "LLM_BASE_URL", "LLM_PROVIDER", "LLM_FALLBACK_API_KEY", "LLM_FALLBACK_MODEL", "LLM_FALLBACK_BASE_URL"] as const;
  const saved = new Map(keys.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
    for (const key of keys) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("sends to the fallback's own URL, key and model when the primary refuses", async () => {
    Object.assign(process.env, {
      LLM_PROVIDER: "openai-compatible", LLM_API_KEY: "bad", LLM_MODEL: "openai/gpt-oss-120b", LLM_BASE_URL: "https://primary.test/v1",
      LLM_FALLBACK_API_KEY: "good", LLM_FALLBACK_MODEL: "gpt-oss-120b", LLM_FALLBACK_BASE_URL: "https://fallback.test/v1",
    });
    const sent: { url: string; auth: string; model: string; effort: unknown }[] = [];
    globalThis.fetch = async (url, init) => {
      const body = JSON.parse(String(init?.body)) as { model: string; reasoning_effort?: string };
      sent.push({ url: String(url), auth: new Headers(init?.headers).get("Authorization") ?? "", model: body.model, effort: body.reasoning_effort });
      return String(url).startsWith("https://primary")
        ? Response.json({ error: { message: "Invalid API Key" } }, { status: 401 })
        : Response.json({ choices: [{ message: { content: "{\"ok\":true}" } }] });
    };
    expect(await createProvider().generateJson(args)).toEqual({ ok: true });
    expect(sent).toEqual([
      { url: "https://primary.test/v1/chat/completions", auth: "Bearer bad", model: "openai/gpt-oss-120b", effort: "low" },
      { url: "https://fallback.test/v1/chat/completions", auth: "Bearer good", model: "gpt-oss-120b", effort: "low" },
    ]);
  });
});
