import express, { type Request, type Response } from "express";
import { z } from "zod";
import { ApiError, sendError } from "../lib/errors.js";
import { demoVoice, keepDemoVoice } from "../demo/demoVoice.js";
import { requireGeminiTtsConfig, speakLine, VOICE_USES } from "../tts/gemini.js";

// "Play a model" for one line (REHEARSAL.md §8.2). The line's text goes to Gemini TTS and the WAV
// comes straight back. Nothing is logged or written to disk, except while recording the demo's own lines
// (demo/demoVoice.ts); those lines are answered from the app with no key.
const limits = new Map<string, { count: number; resetAt: number }>();
const maxLinesPerMinute = 20;

// The talk's lines repeat run after run, and Gemini's free tier allows only a few lines a minute:
// each clip is kept in memory (never on disk), the oldest dropped first, so a line is read once.
const MAX_CLIPS = 300;
const clips = new Map<string, { wav: Buffer; keyName: string }>();
const clipKey = (text: string, style: string, model: string): string => `${model}\n${style}\n${text}`;
function remember(key: string, clip: { wav: Buffer; keyName: string }): void {
  clips.delete(key);
  clips.set(key, clip);
  if (clips.size > MAX_CLIPS) clips.delete(clips.keys().next().value!);
}
/** For tests: forget every clip. */
export const forgetClips = (): void => clips.clear();

const PAUSE_TAG = /<(short|long) pause>/g;
const lineSchema = z.object({
  // A line of the talk: stressed words in capitals; the only tags allowed are Gemini's pauses.
  text: z.string().trim().min(1).max(400).refine((t) => !/[<>]/.test(t.replace(PAUSE_TAG, "")), "Only pause tags are allowed."),
  slow: z.array(z.string().trim().min(1).max(120)).max(5).default([]),
  // Which page asks, so each spends its own keys: the report's model line or missed words, the whole talk or a part.
  use: z.enum(VOICE_USES).default("model"),
});

const STYLE = "A confident presenter speaking to a live audience: clear, warm and varied in pitch, giving the words in capitals extra weight";

export function modelStyle(slow: string[]): string {
  return slow.length ? `${STYLE}, and speaking slowly on ${slow.map((s) => `"${s}"`).join(" and ")}.` : `${STYLE}.`;
}

function isRateLimited(clientId: string): boolean {
  const now = Date.now();
  const limit = limits.get(clientId);
  if (!limit || limit.resetAt <= now) {
    limits.set(clientId, { count: 1, resetAt: now + 60000 });
    return false;
  }
  if (limit.count >= maxLinesPerMinute) return true;
  limit.count += 1;
  return false;
}

export function createTtsRouter(): express.Router {
  const router = express.Router();
  router.post("/line", (request: Request, response: Response) => {
    const clientId = request.header("X-Client-Id")?.trim();
    if (!clientId) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required."));
      return;
    }
    const body = lineSchema.safeParse(request.body);
    if (!body.success) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", "Send one line of the talk, up to 400 characters."));
      return;
    }
    const kept = demoVoice(body.data.text, body.data.slow);
    if (kept) {
      response.setHeader("X-Voice-Key", "demo");
      response.type("audio/wav").send(kept);
      return;
    }
    let config: ReturnType<typeof requireGeminiTtsConfig>;
    try {
      config = requireGeminiTtsConfig(body.data.use);
    } catch (error) {
      sendError(response, error instanceof ApiError ? error : new ApiError(500, "INTERNAL", "Something went wrong."));
      return;
    }
    const style = modelStyle(body.data.slow);
    const key = clipKey(body.data.text, style, `${config.model}/${config.voice}`);
    const known = clips.get(key);
    if (known) {
      remember(key, known);
      response.setHeader("X-Voice-Key", `${known.keyName}, saved`);
      response.type("audio/wav").send(known.wav);
      return;
    }
    if (isRateLimited(clientId)) {
      sendError(response, new ApiError(429, "RATE_LIMITED", "Too many model lines. Try again in a minute."));
      return;
    }
    void speakLine(body.data.text, style, config)
      .then(({ wav, keyName }) => {
        remember(key, { wav, keyName });
        keepDemoVoice(body.data.text, body.data.slow, wav);
        response.setHeader("X-Voice-Key", keyName);
        response.type("audio/wav").send(wav);
      })
      .catch((error: unknown) => {
        sendError(response, error instanceof ApiError ? error : new ApiError(502, "LLM_FAILED", "Gemini speech failed."));
      });
  });
  return router;
}
