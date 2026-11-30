import { ApiError } from "../lib/errors.js";
import type { LlmArgs, LlmProvider } from "./index.js";
import { z } from "zod";

const providerErrorSchema = z.object({
  error: z.object({ message: z.string().optional() }).passthrough(),
}).passthrough();

async function providerErrorMessage(response: Response, apiKey: string): Promise<string | null> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return null;
  }
  const parsed = providerErrorSchema.safeParse(body);
  const message = parsed.success ? parsed.data.error.message : undefined;
  if (!message) return null;
  return message
    .replaceAll(apiKey, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

export class OpenAiCompatibleProvider implements LlmProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly baseUrl: string,
  ) {}

  async generateJson(args: LlmArgs): Promise<unknown> {
    const base = this.baseUrl.replace(/\/$/, "");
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
      const detail = await providerErrorMessage(response, this.apiKey);
      throw new ApiError(
        502,
        "LLM_FAILED",
        `LLM request failed with HTTP ${response.status}.${detail ? ` ${detail}` : ""}`,
      );
    }
    const body = await response.json() as { choices?: { message?: { content?: string } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new ApiError(502, "LLM_FAILED", "The LLM returned no text.");
    return JSON.parse(content);
  }
}
