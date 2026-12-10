import { afterEach, describe, expect, it } from "vitest";
import { BadJsonOutputError, jsonModeFor, OpenAiCompatibleProvider, reasoningEffortFor } from "./openaiCompatible.js";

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

describe("OpenAI-compatible provider and gpt-oss", () => {
  it("turns Groq's json_validate_failed into bad output, so the draft is retried", async () => {
    globalThis.fetch = async () => Response.json({
      error: { message: "Failed to validate JSON.", type: "invalid_request_error", code: "json_validate_failed", failed_generation: "" },
    }, { status: 400 });
    const provider = new OpenAiCompatibleProvider("k", "openai/gpt-oss-20b", "https://example.test/v1");
    await expect(provider.generateJson({ system: "s", user: "u", schemaHint: "{}" })).rejects.toBeInstanceOf(BadJsonOutputError);
  });

  it("sends reasoning_effort only when one is set", async () => {
    const bodies: Record<string, unknown>[] = [];
    globalThis.fetch = async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return Response.json({ choices: [{ message: { content: "{}" } }] });
    };
    await new OpenAiCompatibleProvider("k", "m", "https://example.test/v1", "low").generateJson({ system: "s", user: "u", schemaHint: "{}" });
    await new OpenAiCompatibleProvider("k", "m", "https://example.test/v1").generateJson({ system: "s", user: "u", schemaHint: "{}" });
    expect(bodies[0]?.reasoning_effort).toBe("low");
    expect(bodies[1]).not.toHaveProperty("reasoning_effort");
  });

  it("defaults reasoning effort to low for gpt-oss models only, and lets the variable override it", () => {
    expect(reasoningEffortFor("openai/gpt-oss-20b", undefined)).toBe("low");
    expect(reasoningEffortFor("openai/gpt-oss-120b", "")).toBe("low");
    expect(reasoningEffortFor("llama-3.3-70b-versatile", undefined)).toBeNull();
    expect(reasoningEffortFor("openai/gpt-oss-20b", "medium")).toBe("medium");
    expect(reasoningEffortFor("openai/gpt-oss-20b", "none")).toBeNull();
  });
});

describe("strict JSON mode (LLM_JSON_MODE)", () => {
  const args = { system: "s", user: "u", schemaHint: "{}", jsonSchema: { name: "talk", schema: { type: "object" } } };
  const sentFormat = async (mode: "object" | "schema") => {
    let body: Record<string, unknown> = {};
    globalThis.fetch = async (_url, init) => {
      body = JSON.parse(String(init?.body));
      return Response.json({ choices: [{ message: { content: "{}" } }] });
    };
    await new OpenAiCompatibleProvider("k", "m", "https://example.test/v1", null, mode).generateJson(args);
    return body.response_format;
  };

  it("sends the schema in strict mode only when asked", async () => {
    expect(await sentFormat("schema")).toEqual({ type: "json_schema", json_schema: { name: "talk", strict: true, schema: { type: "object" } } });
    expect(await sentFormat("object")).toEqual({ type: "json_object" });
    expect(jsonModeFor("openai/gpt-oss-120b", undefined)).toBe("schema");
    expect(jsonModeFor("openai/gpt-oss-120b", "object")).toBe("object");
    expect(jsonModeFor("llama-3.3-70b-versatile", "")).toBe("object");
    expect(jsonModeFor("llama-3.3-70b-versatile", "schema")).toBe("schema");
  });
});
