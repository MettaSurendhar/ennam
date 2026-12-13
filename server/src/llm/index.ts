import { ApiError } from "../lib/errors.js";

export type LlmArgs = {
  system: string;
  user: string;
  schemaHint: string;
  /** A strict JSON Schema for the answer, used when the provider runs in "schema" mode (LLM_JSON_MODE). */
  jsonSchema?: { name: string; schema: Record<string, unknown> };
};

export interface LlmProvider {
  generateJson(args: LlmArgs): Promise<unknown>;
}

/** What the AI is asked to do. Each use can have its own Groq key, so one can't spend the other's limit. */
export type LlmUse = "draft" | "fix";

/** Drafting (and reading the brief and images) uses LLM_API_KEY; fixing uses LLM_FIX_API_KEY, or LLM_API_KEY when that is empty. */
export const llmKeyFor = (use: LlmUse): string =>
  (use === "fix" ? process.env.LLM_FIX_API_KEY?.trim() : "") || process.env.LLM_API_KEY?.trim() || "";

export function getLlmConfig(use: LlmUse = "draft"): { provider: string; apiKey: string; model: string; baseUrl: string } {
  return {
    provider: process.env.LLM_PROVIDER?.trim() || "openai-compatible",
    apiKey: llmKeyFor(use),
    model: process.env.LLM_MODEL?.trim() || "",
    baseUrl: process.env.LLM_BASE_URL?.trim() || "",
  };
}

/** The fallback (WP2): an OpenAI-compatible provider, used only when its key, model and base URL are all set. */
export function getFallbackConfig(): { apiKey: string; model: string; baseUrl: string } | null {
  const apiKey = process.env.LLM_FALLBACK_API_KEY?.trim() || "";
  const model = process.env.LLM_FALLBACK_MODEL?.trim() || "";
  const baseUrl = process.env.LLM_FALLBACK_BASE_URL?.trim() || "";
  return apiKey && model && baseUrl ? { apiKey, model, baseUrl } : null;
}

export function requireLlmConfig(model?: string, use: LlmUse = "draft"): { provider: string; apiKey: string; model: string; baseUrl: string } {
  const config = { ...getLlmConfig(use), ...(model ? { model } : {}) };
  if (!config.apiKey) {
    throw new ApiError(503, "KEY_NOT_SET", "No AI key is set.");
  }
  if (!config.model) {
    throw new ApiError(503, "LLM_FAILED", "LLM_MODEL is not set.");
  }
  return config;
}
