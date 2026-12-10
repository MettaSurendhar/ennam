import { ApiError } from "../lib/errors.js";
import { requireLlmConfig } from "./index.js";

// Reading an image the speaker gave as material (K1), with Groq's vision model (console.groq.com/docs/vision):
// an image_url content part with a base64 data URL; at most 20 MB a request. VISION_MODEL is configurable.
export const DEFAULT_VISION_MODEL = "qwen/qwen3.8-27b";
export const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_IMAGE_WORDS = 3000;

export const VISION_PROMPT = [
  "Write down all the text in this image, in reading order, exactly as written.",
  "Then, if it shows a chart, table or diagram, list each value or label it shows, one per line.",
  "Do not interpret, summarise, explain or add anything that is not visible. Plain text only.",
  "If the image has no text and shows no facts, answer with nothing.",
].join("\n");

/** The model's reply as material text: control characters stripped, whitespace tidied, capped. */
export function cleanImageText(raw: string): string {
  const text = raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const words = text.split(/\s+/).filter(Boolean);
  return words.length <= MAX_IMAGE_WORDS ? text : words.slice(0, MAX_IMAGE_WORDS).join(" ");
}

export async function readImage(bytes: Buffer, mime: string): Promise<string> {
  if (!IMAGE_TYPES.has(mime)) throw new ApiError(415, "UNSUPPORTED_FILE", "Upload a PNG, JPG or WebP image.");
  const config = requireLlmConfig();
  if (config.provider !== "openai-compatible" || !config.baseUrl) {
    throw new ApiError(503, "LLM_FAILED", "Reading images needs Groq (LLM_PROVIDER openai-compatible and LLM_BASE_URL).");
  }
  let response: Response;
  try {
    response = await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({
        model: process.env.VISION_MODEL?.trim() || DEFAULT_VISION_MODEL,
        temperature: 0.2,
        messages: [{ role: "user", content: [
          { type: "text", text: VISION_PROMPT },
          { type: "image_url", image_url: { url: `data:${mime};base64,${bytes.toString("base64")}` } },
        ] }],
      }),
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new ApiError(502, "LLM_FAILED", "Ennam couldn't reach the AI to read this image. Try again.");
  }
  if (response.status === 429) throw new ApiError(429, "RATE_LIMITED", "The AI's limit for this minute is reached. Try again shortly.");
  if (!response.ok) throw new ApiError(502, "LLM_FAILED", `Reading the image failed with HTTP ${response.status}.`);
  const body = await response.json() as { choices?: { message?: { content?: unknown } }[] };
  const content = body.choices?.[0]?.message?.content;
  const text = typeof content === "string" ? cleanImageText(content) : "";
  if (!text) throw new ApiError(422, "UNSUPPORTED_FILE", "Ennam found no text or facts in this image.");
  return text;
}
