import { afterEach, describe, expect, it } from "vitest";
import { OpenAiCompatibleProvider } from "./openaiCompatible.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("OpenAI-compatible provider errors", () => {
  it("shows a bounded provider reason without leaking the API key", async () => {
    globalThis.fetch = async () => Response.json({
      error: { message: "Invalid request using test-secret-key" },
    }, { status: 400 });
    const provider = new OpenAiCompatibleProvider("test-secret-key", "test-model", "https://example.test/v1");

    await expect(provider.generateJson({
      system: "Return JSON.",
      user: "Test input.",
      schemaHint: "{}",
    })).rejects.toMatchObject({
      code: "LLM_FAILED",
      message: "LLM request failed with HTTP 400. Invalid request using [redacted]",
    });
  });

  it("parses valid JSON completion content", async () => {
    globalThis.fetch = async () => Response.json({
      choices: [{ message: { content: "{\"ok\":true}" } }],
    });
    const provider = new OpenAiCompatibleProvider("test-key", "test-model", "https://example.test/v1");

    await expect(provider.generateJson({
      system: "Return JSON.",
      user: "Test input.",
      schemaHint: "{}",
    })).resolves.toEqual({ ok: true });
  });
});
