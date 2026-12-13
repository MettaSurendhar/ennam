import { getFallbackConfig } from "./llm/index.js";
import { sttKey } from "./stt/groq.js";
import { anyGeminiKey } from "./tts/gemini.js";

export type ProviderConfig = {
  llmProvider: string;
  llmConfigured: boolean;
  fallbackConfigured: boolean;
  /** Whether fixing and voice-to-text have their own keys (LLM_FIX_API_KEY, STT_API_KEY), not LLM_API_KEY. */
  fixKeySeparate: boolean;
  sttKeySeparate: boolean;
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
    fixKeySeparate: Boolean(process.env.LLM_FIX_API_KEY?.trim()),
    sttKeySeparate: Boolean(process.env.STT_API_KEY?.trim()),
    groqSttConfigured: Boolean(sttKey() && llmProvider === "openai-compatible" && baseUrl && sttModel),
    deepgramConfigured: Boolean(process.env.DEEPGRAM_API_KEY?.trim()),
    geminiTtsConfigured: anyGeminiKey(),
    wisprConfigured: Boolean(process.env.WISPR_API_KEY?.trim()),
  };
}
