// "Play a model" (REHEARSAL.md §8.2): one line of the talk read aloud by Gemini TTS, the way the
// marks ask. Only the line's text is sent; nothing is stored or logged.
import { z } from "zod";
import { ApiError } from "../lib/errors.js";

/** What the voice is for. Each use has its own keys, so one page's listening can't spend another's limit. */
export const VOICE_USES = ["model", "missed", "talk", "part"] as const;
export type VoiceUse = (typeof VOICE_USES)[number];
/** A key, and which list it came from ("model 1", "shared 2"), for ?debug=1. Never the key itself. */
export type VoiceKey = { key: string; name: string; own: boolean };
/** apiKeys: the use's own keys (GEMINI_KEYS_<USE>, comma-separated), then the shared GEMINI_API_KEY, _2 and _3.
 *  Each key from its own Google project: Google's limits are per project. */
export type GeminiTtsConfig = { apiKeys: VoiceKey[]; apiUrl: string; model: string; voice: string };

export const SHARED_KEY_VARS = ["GEMINI_API_KEY", "GEMINI_API_KEY_2", "GEMINI_API_KEY_3"];
export const useKeyVar = (use: VoiceUse): string => `GEMINI_KEYS_${use.toUpperCase()}`;
const REST_MINUTE_MS = 60_000;
const REST_DAY_MS = 60 * 60_000; // a key out for the day is tried again an hour later
// Keys that hit Gemini's limit, and when they may be tried again. Memory only.
const resting = new Map<string, number>();
/** For tests. */
export const forgetResting = (): void => resting.clear();

const MIN_WAV_BYTES = 44 + 24000 * 2 * 0.2; // a header and at least 0.2 s of 24 kHz 16-bit audio
const MAX_WAV_BYTES = 24000 * 2 * 60; // a minute: a line never takes that long

const listOf = (value: string | undefined): string[] => (value ?? "").split(",").map((k) => k.trim()).filter(Boolean);

/** Whether any Gemini key is set, shared or for a use. */
export const anyGeminiKey = (): boolean =>
  SHARED_KEY_VARS.some((name) => Boolean(process.env[name]?.trim())) || VOICE_USES.some((use) => listOf(process.env[useKeyVar(use)]).length > 0);

export function requireGeminiTtsConfig(use: VoiceUse = "model"): GeminiTtsConfig {
  const own = listOf(process.env[useKeyVar(use)]).map((key, i) => ({ key, name: `${use} ${i + 1}`, own: true }));
  const shared = SHARED_KEY_VARS.map((name) => process.env[name]?.trim() || "").filter(Boolean).map((key, i) => ({ key, name: `shared ${i + 1}`, own: false }));
  const seen = new Set<string>();
  const apiKeys = [...own, ...shared].filter((k) => !seen.has(k.key) && Boolean(seen.add(k.key)));
  if (apiKeys.length === 0) throw new ApiError(503, "KEY_NOT_SET", "No Gemini key is set.");
  return {
    apiKeys,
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

/** The clip and the key that read it. */
export async function speakLine(text: string, style: string, config: GeminiTtsConfig): Promise<{ wav: Buffer; keyName: string }> {
  // The use's own keys first, then the shared ones; rested keys after both. A key that hits its limit rests and the next is tried.
  const now = Date.now();
  const rank = (k: VoiceKey): number => ((resting.get(k.key) ?? 0) > now ? 2 : 0) + (k.own ? 0 : 1);
  const keys = [...config.apiKeys].sort((a, b) => rank(a) - rank(b));
  let limited: ApiError | null = null; // the last key's error, when every key failed
  for (const k of keys) {
    try {
      return { wav: await speakWith(k.key, text, style, config), keyName: k.name };
    } catch (error) {
      // A limited or refused key rests; the next one is tried. Anything else is a real failure.
      if (!(error instanceof ApiError) || (error.code !== "RATE_LIMITED" && !/refused the key/.test(error.message))) throw error;
      resting.set(k.key, Date.now() + (/daily|refused/.test(error.message) ? REST_DAY_MS : REST_MINUTE_MS));
      limited = error;
    }
  }
  throw limited!;
}

async function speakWith(apiKey: string, text: string, style: string, config: GeminiTtsConfig): Promise<Buffer> {
  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}/interactions`, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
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
  if (response.status === 401 || response.status === 403) throw new ApiError(502, "LLM_FAILED", "Gemini refused the key. Check GEMINI_API_KEY (and _2, _3) and GEMINI_KEYS_*.");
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
