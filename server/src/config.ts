export type ProviderConfig = {
  llmProvider: string;
  llmConfigured: boolean;
  wisprConfigured: boolean;
};

export function readProviderConfig(): ProviderConfig {
  return {
    llmProvider: process.env.LLM_PROVIDER ?? "gemini",
    llmConfigured: Boolean(process.env.LLM_API_KEY?.trim()),
    wisprConfigured: Boolean(process.env.WISPR_API_KEY?.trim()),
  };
}
