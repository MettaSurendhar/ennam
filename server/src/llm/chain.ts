import { ApiError } from "../lib/errors.js";
import type { LlmArgs, LlmProvider } from "./index.js";
import { ProviderHttpError } from "./openaiCompatible.js";

// The fallback chain (WP2, docs/AI.md §8): primary, then fallback. A provider failure (HTTP error or timeout)
// moves to the next provider. Bad output (invalid JSON) isn't a provider failure: it goes back to the caller,
// whose retry fixes it.

export const BUSY_MESSAGE = "The AI service is busy. Try again in a moment.";

export const USED_UP_MESSAGE = "Ennam's free AI is used up for today. Paste your own script and rehearse now, or come back tomorrow.";

/** 429, 5xx and timeouts mean "busy": the user can simply try again. */
export const isBusy = (error: ProviderHttpError): boolean =>
  error.httpStatus === "timeout" || error.httpStatus === 429 || error.httpStatus >= 500;

export class ProviderChain implements LlmProvider {
  constructor(private readonly providers: readonly LlmProvider[]) {}

  async generateJson(args: LlmArgs): Promise<unknown> {
    let last: ProviderHttpError | null = null;
    let busy = false;
    let usedUp = false;
    for (const provider of this.providers) {
      try {
        return await provider.generateJson(args);
      } catch (error) {
        if (!(error instanceof ProviderHttpError)) throw error;
        last = error;
        if (error.daily) usedUp = true;
        else busy ||= isBusy(error);
      }
    }
    // Busy wins over other failures: Groq's raw 429 text (with the account's organisation id) never reaches the user.
    if (!busy && usedUp) throw new ApiError(429, "FREE_AI_USED_UP", USED_UP_MESSAGE);
    if (busy || !last) throw new ApiError(503, "PROVIDER_BUSY", BUSY_MESSAGE);
    throw last;
  }
}
