import { ApiError } from "../lib/errors.js";
import type { LlmArgs, LlmProvider } from "./index.js";

export class GeminiProvider implements LlmProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly baseUrl: string,
  ) {}

  async generateJson(args: LlmArgs): Promise<unknown> {
    const configuredBase = this.baseUrl || "https://generativelanguage.googleapis.com/v1beta/openai";
    const base = configuredBase.replace(/\/$/, "");
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: "system", content: `${args.system}\n\nOutput exactly this JSON shape:\n${args.schemaHint}` },
          { role: "user", content: args.user },
        ],
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) {
      throw new ApiError(502, "LLM_FAILED", `LLM request failed with HTTP ${response.status}.`);
    }
    const body = await response.json() as { choices?: { message?: { content?: string } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new ApiError(502, "LLM_FAILED", "The LLM returned no text.");
    return JSON.parse(content);
  }
}
