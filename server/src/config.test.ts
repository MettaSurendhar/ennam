import { afterEach, describe, expect, it } from "vitest";
import { readProviderConfig } from "./config.js";

const configKeys = ["LLM_API_KEY", "LLM_PROVIDER", "LLM_BASE_URL", "LLM_MODEL", "STT_MODEL"] as const;
const originalConfig = new Map(configKeys.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of configKeys) {
    const value = originalConfig.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("provider configuration", () => {
  it("reports Groq transcription when key, compatible endpoint and STT model are configured", () => {
    process.env.LLM_API_KEY = "test-key";
    process.env.LLM_PROVIDER = "openai-compatible";
    process.env.LLM_BASE_URL = "https://api.groq.com/openai/v1";
    process.env.STT_MODEL = "whisper-large-v3-turbo";

    expect(readProviderConfig().groqSttConfigured).toBe(true);
  });

  it("keeps Groq transcription disabled without a key", () => {
    delete process.env.LLM_API_KEY;
    process.env.LLM_PROVIDER = "openai-compatible";
    process.env.LLM_BASE_URL = "https://api.groq.com/openai/v1";
    process.env.STT_MODEL = "whisper-large-v3-turbo";

    expect(readProviderConfig().groqSttConfigured).toBe(false);
  });
});
