// "Play a model" (REHEARSAL.md §8.2): one line of the talk read aloud by Gemini TTS, the way the
// marks ask. Only the line's text is sent; nothing is stored or logged.
import { z } from "zod";
import { ApiError } from "../lib/errors.js";

export type GeminiTtsConfig = { apiKey: string; apiUrl: string; model: string; voice: string };

const MIN_WAV_BYTES = 44 + 24000 * 2 * 0.2; // a header and at least 0.2 s of 24 kHz 16-bit audio
const MAX_WAV_BYTES = 24000 * 2 * 60; // a minute: a line never takes that long

export function requireGeminiTtsConfig(): GeminiTtsConfig {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
  if (!apiKey) throw new ApiError(503, "KEY_NOT_SET", "No Gemini key is set.");
  return {
    apiKey,
    apiUrl: (process.env.GEMINI_API_URL?.trim() || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, ""),
    model: process.env.GEMINI_TTS_MODEL?.trim() || "gemini-3.8-flash-tts",
    voice: process.env.GEMINI_TTS_VOICE?.trim() || "Charon",
  };
}

// The Interactions API returns steps; the audio is a base64 WAV in a step's content.
const responseSchema = z.object({
  steps: z.array(z.object({ content: z.array(z.object({ type: z.string(), data: z.string().optional() })).optional() })),
});

/** A WAV is checked before it reaches the speaker: a RIFF/WAVE header and a sensible length. */
export function checkWav(audio: Buffer): boolean {
  return audio.length >= MIN_WAV_BYTES && audio.length <= MAX_WAV_BYTES
    && audio.toString("ascii", 0, 4) === "RIFF" && audio.toString("ascii", 8, 12) === "WAVE";
}

/**
 * text: the line as it should be said, a verbatim transcript (stressed words in capitals, pause
 * tags inline). style: how to say it, which Gemini keeps apart from the words.
 */
/** Which of Gemini's limits was reached, from its error text (it names the quota), in plain words. */
export function limitMessage(body: string): string {
  if (/per_?day|perday|daily/i.test(body)) return "Gemini's daily limit for this key is used up. Lines already read still play; new ones wait until it resets.";
  if (/per_?minute|perminute/i.test(body)) return "Gemini's per-minute limit is reached. Try again in a minute.";
  return "Gemini's limit is reached. Try again in a minute.";
}

export async function speakLine(text: string, style: string, config: GeminiTtsConfig): Promise<Buffer> {
  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}/interactions`, {
      method: "POST",
      headers: { "x-goog-api-key": config.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.model,
        input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style }] }] }],
        response_format: { type: "audio", mime_type: "audio/wav" },
        generation_config: { speech_config: [{ voice: config.voice }] },
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new ApiError(502, "LLM_FAILED", "Gemini could not be reached. Check your connection and try again.");
  }
  if (response.status === 401 || response.status === 403) throw new ApiError(502, "LLM_FAILED", "Gemini refused the key. Check GEMINI_API_KEY.");
  if (response.status === 429) throw new ApiError(429, "RATE_LIMITED", limitMessage(await response.text().catch(() => "")));
  if (!response.ok) throw new ApiError(502, "LLM_FAILED", `Gemini speech failed with HTTP ${response.status}. Check GEMINI_TTS_MODEL.`);
  const parsed = responseSchema.safeParse(await response.json().catch(() => null));
  const data = parsed.success
    ? parsed.data.steps.flatMap((s) => s.content ?? []).filter((c) => c.type === "audio" && c.data).at(-1)?.data
    : undefined;
  const audio = data ? Buffer.from(data, "base64") : null;
  if (!audio || !checkWav(audio)) throw new ApiError(502, "LLM_BAD_OUTPUT", "Gemini returned no usable audio.");
  return audio;
}
