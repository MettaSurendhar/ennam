// Deepgram live listening for rehearsals (REHEARSAL.md §4.2). The browser streams the mic straight
// to Deepgram; this server only hands it a short-lived token, so the key never leaves the server.
// No audio or words pass through here.
import { z } from "zod";
import { ApiError } from "../lib/errors.js";

export type DeepgramConfig = { apiKey: string; apiUrl: string; model: string; language: string };
export type DeepgramGrant = { token: string; expiresIn: number; listenUrl: string; model: string; language: string };

const grantSchema = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() });

export function requireDeepgramConfig(): DeepgramConfig {
  const apiKey = process.env.DEEPGRAM_API_KEY?.trim() || "";
  if (!apiKey) throw new ApiError(503, "KEY_NOT_SET", "No Deepgram key is set.");
  return {
    apiKey,
    apiUrl: (process.env.DEEPGRAM_API_URL?.trim() || "https://api.deepgram.com").replace(/\/$/, ""),
    model: process.env.DEEPGRAM_MODEL?.trim() || "nova-3",
    language: process.env.DEEPGRAM_LANGUAGE?.trim() || "en-IN",
  };
}

/** A token valid for opening one connection; the connection stays open after it expires. */
export async function grantDeepgramToken(config: DeepgramConfig): Promise<DeepgramGrant> {
  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}/v1/auth/grant`, {
      method: "POST",
      headers: { Authorization: `Token ${config.apiKey}` },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new ApiError(502, "STT_FAILED", "Deepgram could not be reached. Check your connection and try again.");
  }
  if (response.status === 401) throw new ApiError(502, "STT_FAILED", "Deepgram refused the key. Check DEEPGRAM_API_KEY.");
  if (response.status === 403) {
    throw new ApiError(502, "STT_FAILED", "This Deepgram key can't create listening tokens. Create a key with the Member role or higher in Deepgram's console.");
  }
  if (!response.ok) throw new ApiError(502, "STT_FAILED", `Deepgram token request failed with HTTP ${response.status}.`);
  const body = grantSchema.safeParse(await response.json().catch(() => null));
  if (!body.success) throw new ApiError(502, "STT_FAILED", "Deepgram returned an unreadable token.");
  return {
    token: body.data.access_token,
    expiresIn: body.data.expires_in,
    listenUrl: `${config.apiUrl.replace(/^http/, "ws")}/v1/listen`,
    model: config.model,
    language: config.language,
  };
}
