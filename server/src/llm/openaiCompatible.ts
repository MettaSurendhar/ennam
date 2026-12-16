import { ApiError } from "../lib/errors.js";
import type { LlmArgs, LlmProvider } from "./index.js";
import { z } from "zod";

const providerErrorSchema = z.object({
  error: z.object({ message: z.string().optional(), code: z.string().optional() }).passthrough(),
}).passthrough();

/** Groq answers HTTP 400 with code "json_validate_failed" when the model's output isn't valid JSON (seen live, 10 Dec). */
export class BadJsonOutputError extends Error {
  constructor() {
    super("The model's answer was not valid JSON.");
  }
}

/** A provider's HTTP failure or timeout, which the fallback chain (chain.ts) may pass to the next provider. */
export class ProviderHttpError extends ApiError {
  /** `daily`: the account's limit for the whole day is reached, so trying again soon won't help. */
  constructor(readonly httpStatus: number | "timeout", message: string, readonly daily = false) {
    super(502, "LLM_FAILED", message);
  }
}

/** Groq names the limit in its 429's message: "…on tokens per day (TPD): Limit 200000…". */
export const isDailyLimit = (status: number, message: string | null | undefined): boolean =>
  status === 429 && /\bper day\b|\b[TR]PD\b/i.test(message ?? "");

// gpt-oss is named "openai/gpt-oss-120b" on Groq and "gpt-oss-120b" on Cerebras.
const isGptOss = (model: string): boolean => /(^|\/)gpt-oss/.test(model);

/**
 * Groq documents `reasoning_effort` (low, medium, high) only for openai/gpt-oss-20b and -120b. At the default
 * effort they returned no answer in JSON mode in our eval; "low" answered every time. LLM_REASONING_EFFORT
 * overrides it; "none" sends nothing.
 */
export type JsonMode = "object" | "schema";

/**
 * LLM_JSON_MODE: "schema" sends Groq's strict structured outputs when a call has a schema; "object" sends json_object.
 * Empty: "schema" for openai/gpt-oss models (Groq documents strict mode for both; on the eval, 120b passed 5/6 in
 * schema mode against 3/6 in object mode), "object" for other models.
 */
export function jsonModeFor(model: string, configured: string | undefined): JsonMode {
  const value = configured?.trim().toLowerCase();
  if (value === "schema" || value === "object") return value;
  return isGptOss(model) ? "schema" : "object";
}

export function reasoningEffortFor(model: string, configured: string | undefined): string | null {
  const value = configured?.trim().toLowerCase();
  if (value === "none") return null;
  if (value) return value;
  return isGptOss(model) ? "low" : null;
}

/**
 * A 429 with a short Retry-After (seconds, the standard HTTP header) is worth one wait: on Groq's free tier a
 * draft's retry can pass the per-minute token limit, and the window frees up within seconds (manual test, 11 Dec).
 */
export const MAX_RETRY_AFTER_S = 20;

export function retryAfterSeconds(response: Response): number | null {
  const seconds = Number(response.headers.get("retry-after"));
  return Number.isFinite(seconds) && seconds > 0 && seconds <= MAX_RETRY_AFTER_S ? seconds : null;
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

type ProviderErrorDetail = { code: string | null; message: string | null };

async function providerError(response: Response, apiKey: string): Promise<ProviderErrorDetail> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { code: null, message: null };
  }
  const parsed = providerErrorSchema.safeParse(body);
  const code = parsed.success ? parsed.data.error.code ?? null : null;
  const message = parsed.success ? parsed.data.error.message : undefined;
  if (!message) return { code, message: null };
  return { code, message: message
    .replaceAll(apiKey, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240) };
}

export class OpenAiCompatibleProvider implements LlmProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly baseUrl: string,
    private readonly reasoningEffort: string | null = null,
    private readonly jsonMode: JsonMode = "object",
    private readonly timeoutMs = 60000,
  ) {}

  async generateJson(args: LlmArgs): Promise<unknown> {
    const base = this.baseUrl.replace(/\/$/, "");
    let response = await this.send(base, args);
    const retryAfter = response.status === 429 ? retryAfterSeconds(response) : null;
    if (retryAfter !== null) {
      await wait(retryAfter * 1000);
      response = await this.send(base, args);
    }

    if (!response.ok) {
      const detail = await providerError(response, this.apiKey);
      if (response.status === 400 && detail.code === "json_validate_failed") throw new BadJsonOutputError();
      throw new ProviderHttpError(
        response.status,
        `LLM request failed with HTTP ${response.status}.${detail.message ? ` ${detail.message}` : ""}`,
        isDailyLimit(response.status, detail.message),
      );
    }
    const body = await response.json() as { choices?: { message?: { content?: string } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new ApiError(502, "LLM_FAILED", "The LLM returned no text.");
    return JSON.parse(content);
  }

  private async send(base: string, args: LlmArgs): Promise<Response> {
    try {
      return await this.post(base, args);
    } catch (error) {
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
        throw new ProviderHttpError("timeout", `LLM request timed out after ${this.timeoutMs} ms.`);
      }
      throw new ProviderHttpError(503, "LLM request could not reach the provider.");
    }
  }

  private post(base: string, args: LlmArgs): Promise<Response> {
    return fetch(`${base}/chat/completions`, {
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
        response_format: this.jsonMode === "schema" && args.jsonSchema
          ? { type: "json_schema", json_schema: { name: args.jsonSchema.name, strict: true, schema: args.jsonSchema.schema } }
          : { type: "json_object" },
        ...(this.reasoningEffort ? { reasoning_effort: this.reasoningEffort } : {}),
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
  }
}
