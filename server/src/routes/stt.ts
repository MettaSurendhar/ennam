import express, { type Request, type Response } from "express";
import multer from "multer";
import { ApiError, sendError } from "../lib/errors.js";
import { groqSttLanguageSchema, requireGroqSttConfig, transcribeWithGroq } from "../stt/groq.js";

const maxAudioBytes = 25 * 1024 * 1024;
const allowedAudioTypes = new Set([
  "audio/flac",
  "audio/m4a",
  "audio/mp3",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
  "audio/x-flac",
  "audio/x-m4a",
  "audio/x-wav",
]);
const transcriptionLimits = new Map<string, { count: number; resetAt: number }>();
const maxTranscriptionsPerMinute = 10;

function isRateLimited(clientId: string): boolean {
  const now = Date.now();
  for (const [id, limit] of transcriptionLimits) {
    if (limit.resetAt <= now) transcriptionLimits.delete(id);
  }
  const limit = transcriptionLimits.get(clientId);
  if (!limit || limit.resetAt <= now) {
    transcriptionLimits.set(clientId, { count: 1, resetAt: now + 60000 });
    return false;
  }
  if (limit.count >= maxTranscriptionsPerMinute) return true;
  limit.count += 1;
  return false;
}

function uploadError(error: unknown): ApiError {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "LIMIT_FILE_SIZE") {
    return new ApiError(413, "UPLOAD_TOO_LARGE", "Audio must be 25 MB or smaller.");
  }
  if (error instanceof ApiError) return error;
  return new ApiError(415, "UNSUPPORTED_FILE", "Upload a supported audio recording.");
}

export function createSttRouter(): express.Router {
  const router = express.Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxAudioBytes, files: 1 },
  });

  router.post("/groq", (request: Request, response: Response) => {
    const clientId = request.header("X-Client-Id")?.trim();
    if (!clientId) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required."));
      return;
    }
    if (isRateLimited(clientId)) {
      sendError(response, new ApiError(429, "RATE_LIMITED", "Too many transcription requests. Try again in a minute."));
      return;
    }

    upload.single("audio")(request, response, (error: unknown) => {
      if (error) {
        sendError(response, uploadError(error));
        return;
      }

      const file = request.file;
      if (!file) {
        sendError(response, new ApiError(400, "VALIDATION_ERROR", "Add an audio recording."));
        return;
      }
      if (file.size === 0) {
        sendError(response, new ApiError(400, "VALIDATION_ERROR", "The audio recording is empty."));
        return;
      }
      if (!allowedAudioTypes.has(file.mimetype.split(";")[0] ?? "")) {
        sendError(response, new ApiError(415, "UNSUPPORTED_FILE", "Upload a supported audio recording."));
        return;
      }
      const language = groqSttLanguageSchema.safeParse(request.body?.language);
      if (!language.success) {
        sendError(response, new ApiError(400, "VALIDATION_ERROR", "Choose Tamil/Tanglish or English for transcription."));
        return;
      }

      let config: ReturnType<typeof requireGroqSttConfig>;
      try {
        config = requireGroqSttConfig();
      } catch (configError) {
        if (configError instanceof ApiError) {
          sendError(response, configError);
          return;
        }
        sendError(response, new ApiError(500, "INTERNAL", "Something went wrong."));
        return;
      }

      void transcribeWithGroq(file.buffer, file.mimetype, config, language.data)
        .then((text) => response.json({ text }))
        .catch((transcriptionError: unknown) => {
          if (transcriptionError instanceof ApiError) {
            sendError(response, transcriptionError);
          } else {
            sendError(response, new ApiError(502, "STT_FAILED", "Groq transcription failed. Try again or type the transcript."));
          }
        });
    });
  });

  return router;
}
