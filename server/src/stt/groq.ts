import { z } from "zod";
import { ApiError } from "../lib/errors.js";
import { isDailyLimit } from "../llm/openaiCompatible.js";

type GroqConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
};

export const groqSttLanguageSchema = z.enum(["auto", "ta", "en", "ta-Latn", "hi-Latn"]);
export type GroqSttLanguage = z.infer<typeof groqSttLanguageSchema>;

// "ta-Latn" (Tamil in Latin letters, the BCP 47 tag) is Tanglish: Tamil and English mixed, in English letters.
// Whisper's "ta" forces Tamil script, and on mixed speech it invents words. So Tanglish goes as "en" with a style
// prompt, which Groq documents as steering "style or how to spell unfamiliar words" (max 224 tokens).
// The prompt is about no topic, so its words can't leak into a brief.
export const TANGLISH_PROMPT = "Naan oru talk pannanum. Indha project pathi konjam sollren. Namma team la ellarum nalla work pannom, result um nalla vandhuchu. Next enna pannanum na, adha kadaisi la solren.";
// "hi-Latn" is Hinglish, sent the same way for the same reason.
export const HINGLISH_PROMPT = "Mujhe ek talk deni hai. Is project ke baare mein thoda bata raha hoon. Hamari team ne sabne accha kaam kiya, result bhi accha aaya. Aage kya karna hai, woh end mein bataunga.";

// "auto" is sent as Tanglish. Left to detect the language, Whisper took a Tanglish brief for Tamil and wrote
// garbled Tamil script (100% wrong, 12 Dec); as Tanglish, English stayed near-perfect and Tanglish readable.
// Hindi and Hinglish speakers pick "hi-Latn".
export function whisperRequest(language: GroqSttLanguage): { language: "ta" | "en" | null; prompt: string | null } {
  if (language === "auto" || language === "ta-Latn") return { language: "en", prompt: TANGLISH_PROMPT };
  if (language === "hi-Latn") return { language: "en", prompt: HINGLISH_PROMPT };
  return { language, prompt: null };
}

const transcriptionSchema = z.object({ text: z.string().trim().min(1) });
const clipSchema = z.object({ text: z.string().trim() });

/** Options for short rehearsal clips: a spelling hint, and silence may come back empty. */
export type GroqClipOptions = { prompt?: string; allowEmpty?: boolean };

/** Voice-to-text uses STT_API_KEY, or LLM_API_KEY when that is empty. */
export const sttKey = (): string => process.env.STT_API_KEY?.trim() || process.env.LLM_API_KEY?.trim() || "";

export function requireGroqSttConfig(): GroqConfig {
  const apiKey = sttKey();
  if (!apiKey) throw new ApiError(503, "KEY_NOT_SET", "No AI key is set.");

  const provider = process.env.LLM_PROVIDER?.trim() || "openai-compatible";
  const baseUrl = process.env.LLM_BASE_URL?.trim() || "";
  const model = process.env.STT_MODEL?.trim() || "";
  if (provider !== "openai-compatible" || !baseUrl || !model) {
    throw new ApiError(503, "STT_FAILED", "Groq speech transcription is not configured. Check LLM_PROVIDER, LLM_BASE_URL and STT_MODEL.");
  }
  return { apiKey, baseUrl: baseUrl.replace(/\/$/, ""), model };
}

function audioExtension(mimeType: string): string {
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return "m4a";
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return "mp3";
  return "webm";
}

export async function transcribeWithGroq(
  audio: Buffer,
  mimeType: string,
  config: GroqConfig,
  language: GroqSttLanguage,
  options: GroqClipOptions = {},
): Promise<string> {
  const audioBytes = new ArrayBuffer(audio.byteLength);
  new Uint8Array(audioBytes).set(audio);
  const form = new FormData();
  form.set("file", new Blob([audioBytes], { type: mimeType }), `recording.${audioExtension(mimeType)}`);
  form.set("model", config.model);
  const whisper = whisperRequest(language);
  if (whisper.language) form.set("language", whisper.language);
  if (whisper.prompt) form.set("prompt", whisper.prompt);
  form.set("response_format", "json");
  if (options.prompt) form.set("prompt", options.prompt);

  let response: Response;
  try {
    response = await fetch(`${config.baseUrl}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}` },
      body: form,
      signal: AbortSignal.timeout(120000),
    });
  } catch {
    throw new ApiError(502, "STT_FAILED", "Groq transcription could not be reached. Check your connection and try again.");
  }

  if (response.status === 429) {
    if (isDailyLimit(429, await response.text().catch(() => ""))) {
      throw new ApiError(429, "FREE_AI_USED_UP", "Ennam's free voice-to-text is used up for today. Type your words instead.");
    }
    throw new ApiError(429, "RATE_LIMITED", "Groq's limit for this minute is reached. Try again shortly.");
  }
  if (!response.ok) {
    throw new ApiError(502, "STT_FAILED", `Groq transcription failed with HTTP ${response.status}. Check the model and audio format.`);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(502, "STT_FAILED", "Groq returned an unreadable transcription response.");
  }
  const result = (options.allowEmpty ? clipSchema : transcriptionSchema).safeParse(body);
  if (!result.success) {
    throw new ApiError(502, "STT_FAILED", "Groq returned an empty or invalid transcription.");
  }
  return result.data.text;
}
