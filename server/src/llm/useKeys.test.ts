import { afterEach, describe, expect, it } from "vitest";
import { readProviderConfig } from "../config.js";
import { requireGroqSttConfig, sttKey } from "../stt/groq.js";
import { llmKeyFor } from "./index.js";
import { createProvider } from "./provider.js";

// Drafting, fixing and voice-to-text each have a Groq key, so one can't spend the others' limits.
const KEYS = ["LLM_API_KEY", "LLM_FIX_API_KEY", "STT_API_KEY", "LLM_MODEL", "LLM_BASE_URL", "LLM_PROVIDER", "STT_MODEL", "LLM_FALLBACK_API_KEY"] as const;
const saved = new Map(KEYS.map((key) => [key, process.env[key]]));
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const key of KEYS) {
    const value = saved.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function setKeys(keys: Partial<Record<(typeof KEYS)[number], string>>): void {
  for (const key of KEYS) delete process.env[key];
  Object.assign(process.env, { LLM_PROVIDER: "openai-compatible", LLM_MODEL: "openai/gpt-oss-120b", LLM_BASE_URL: "https://groq.test/v1", STT_MODEL: "whisper-large-v3" }, keys);
}

describe("a key for each use", () => {
  it("uses each use's own key when it is set", () => {
    setKeys({ LLM_API_KEY: "draft", LLM_FIX_API_KEY: "fix", STT_API_KEY: "stt" });
    expect([llmKeyFor("draft"), llmKeyFor("fix"), sttKey()]).toEqual(["draft", "fix", "stt"]);
    expect(requireGroqSttConfig().apiKey).toBe("stt");
    expect(readProviderConfig()).toMatchObject({ fixKeySeparate: true, sttKeySeparate: true, groqSttConfigured: true });
  });

  it("falls back to LLM_API_KEY when a use has no key of its own", () => {
    setKeys({ LLM_API_KEY: "draft" });
    expect([llmKeyFor("draft"), llmKeyFor("fix"), sttKey()]).toEqual(["draft", "draft", "draft"]);
    expect(readProviderConfig()).toMatchObject({ fixKeySeparate: false, sttKeySeparate: false, groqSttConfigured: true });
  });

  it("voice-to-text works with only its own key", () => {
    setKeys({ STT_API_KEY: "stt" });
    expect(requireGroqSttConfig().apiKey).toBe("stt");
    expect(() => createProvider("draft")).toThrow("No AI key is set.");
  });

  it("sends fixing to Groq with the fixing key, and drafting with the drafting key", async () => {
    setKeys({ LLM_API_KEY: "draft", LLM_FIX_API_KEY: "fix" });
    const sent: string[] = [];
    globalThis.fetch = async (_url, init) => {
      sent.push(new Headers(init?.headers).get("Authorization") ?? "");
      return Response.json({ choices: [{ message: { content: "{\"ok\":true}" } }] });
    };
    const args = { system: "s", user: "u", schemaHint: "{}" };
    await createProvider("fix").generateJson(args);
    await createProvider("draft").generateJson(args);
    expect(sent).toEqual(["Bearer fix", "Bearer draft"]);
  });
});
