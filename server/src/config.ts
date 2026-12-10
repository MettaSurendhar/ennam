import { getFallbackConfig } from "./llm/index.js";

export type ProviderConfig = {
  llmProvider: string;
  llmConfigured: boolean;
  fallbackConfigured: boolean;
  groqSttConfigured: boolean;
  deepgramConfigured: boolean;
  geminiTtsConfigured: boolean;
  wisprConfigured: boolean;
};

export function readProviderConfig(): ProviderConfig {
  const llmProvider = process.env.LLM_PROVIDER?.trim() || "openai-compatible";
  const apiKey = process.env.LLM_API_KEY?.trim() || "";
  const baseUrl = process.env.LLM_BASE_URL?.trim() || "";
  const sttModel = process.env.STT_MODEL?.trim() || "";
  return {
    llmProvider,
    llmConfigured: Boolean(apiKey),
    fallbackConfigured: getFallbackConfig() !== null,
    groqSttConfigured: Boolean(apiKey && llmProvider === "openai-compatible" && baseUrl && sttModel),
    deepgramConfigured: Boolean(process.env.DEEPGRAM_API_KEY?.trim()),
    geminiTtsConfigured: ["GEMINI_API_KEY", "GEMINI_API_KEY_2", "GEMINI_API_KEY_3"].some((name) => Boolean(process.env[name]?.trim())),
    wisprConfigured: Boolean(process.env.WISPR_API_KEY?.trim()),
  };
}
