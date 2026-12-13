import { ApiError } from "../lib/errors.js";
import { ProviderChain } from "./chain.js";
import { GeminiProvider } from "./gemini.js";
import { getFallbackConfig, requireLlmConfig, type LlmProvider, type LlmUse } from "./index.js";
import { jsonModeFor, OpenAiCompatibleProvider, reasoningEffortFor } from "./openaiCompatible.js";

const DEFAULT_TIMEOUT_MS = 30000;

export function timeoutMs(): number {
  const value = Number(process.env.LLM_TIMEOUT_MS);
  return Number.isFinite(value) && value >= 1000 ? value : DEFAULT_TIMEOUT_MS;
}

/** The primary provider alone. The eval uses it, so it measures one model; `model` overrides LLM_MODEL. */
export function createPrimaryProvider(model?: string, use: LlmUse = "draft"): LlmProvider {
  const config = requireLlmConfig(model, use);
  if (config.provider === "openai-compatible") {
    if (!config.baseUrl) throw new ApiError(503, "LLM_FAILED", "LLM_BASE_URL is not set.");
    return new OpenAiCompatibleProvider(config.apiKey, config.model, config.baseUrl, reasoningEffortFor(config.model, process.env.LLM_REASONING_EFFORT), jsonModeFor(config.model, process.env.LLM_JSON_MODE), timeoutMs());
  }
  return new GeminiProvider(config.apiKey, config.model, config.baseUrl);
}

/** What the routes use: the primary (with the use's key), then the fallback when LLM_FALLBACK_* is set (WP2). */
export function createProvider(use: LlmUse = "draft"): LlmProvider {
  const primary = createPrimaryProvider(undefined, use);
  const fallback = getFallbackConfig();
  if (!fallback) return new ProviderChain([primary]);
  return new ProviderChain([primary, new OpenAiCompatibleProvider(
    fallback.apiKey, fallback.model, fallback.baseUrl,
    reasoningEffortFor(fallback.model, process.env.LLM_FALLBACK_REASONING_EFFORT),
    jsonModeFor(fallback.model, process.env.LLM_FALLBACK_JSON_MODE),
    timeoutMs(),
  )]);
}
