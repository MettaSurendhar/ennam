import { ApiError } from "../lib/errors.js";
import { GeminiProvider } from "./gemini.js";
import { requireLlmConfig, type LlmProvider } from "./index.js";
import { jsonModeFor, OpenAiCompatibleProvider, reasoningEffortFor } from "./openaiCompatible.js";

/** The configured provider, shared by the routes and the eval. `model` overrides LLM_MODEL (the eval's --model). */
export function createProvider(model?: string): LlmProvider {
  const config = requireLlmConfig(model);
  if (config.provider === "openai-compatible") {
    if (!config.baseUrl) throw new ApiError(503, "LLM_FAILED", "LLM_BASE_URL is not set.");
    return new OpenAiCompatibleProvider(config.apiKey, config.model, config.baseUrl, reasoningEffortFor(config.model, process.env.LLM_REASONING_EFFORT), jsonModeFor(config.model, process.env.LLM_JSON_MODE));
  }
  return new GeminiProvider(config.apiKey, config.model, config.baseUrl);
}
