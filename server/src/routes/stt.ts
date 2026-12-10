import express, { type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { ApiError, sendError } from "../lib/errors.js";
import { grantDeepgramToken, requireDeepgramConfig, transcribeRecording } from "../stt/deepgram.js";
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
// Rehearsal sends one clip every 3.4 s or more while you speak (Groq allows 20 requests a minute).
const maxClipBytes = 2 * 1024 * 1024;
const maxClipsPerMinute = 20;
const clipTermsSchema = z.string().max(500).optional();
// One Deepgram token per run start or resume after a dropped connection.
const maxDeepgramTokensPerMinute = 10;
// The careful pass after a run: one recording per run, 16 kHz WAV (about 2 MB a minute).
const maxRecordingBytes = 25 * 1024 * 1024;
const maxRecordingsPerMinute = 6;
const runTermsSchema = z.array(z.string().trim().min(1).max(60)).max(100);

function isRateLimited(clientId: string, max = maxTranscriptionsPerMinute): boolean {
  const now = Date.now();
  for (const [id, limit] of transcriptionLimits) {
    if (limit.resetAt <= now) transcriptionLimits.delete(id);
  }
  const limit = transcriptionLimits.get(clientId);
  if (!limit || limit.resetAt <= now) {
    transcriptionLimits.set(clientId, { count: 1, resetAt: now + 60000 });
    return false;
  }
  if (limit.count >= max) return true;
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

  // Rehearsal clips (trial, REHEARSAL.md §4.1): 16 kHz WAV, English, the must-say terms as a spelling hint.
  // Nothing is stored or logged: the clip and its words go straight back to the browser.
  const clipUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxClipBytes, files: 1 } });
  router.post("/groq/rehearse", (request: Request, response: Response) => {
    const clientId = request.header("X-Client-Id")?.trim();
    if (!clientId) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required."));
      return;
    }
    if (isRateLimited(`rehearse:${clientId}`, maxClipsPerMinute)) {
      sendError(response, new ApiError(429, "RATE_LIMITED", "Too many clips. Try again in a minute."));
      return;
    }
    clipUpload.single("audio")(request, response, (error: unknown) => {
      if (error) {
        sendError(response, uploadError(error));
        return;
      }
      const file = request.file;
      if (!file || file.size === 0) {
        sendError(response, new ApiError(400, "VALIDATION_ERROR", "Add an audio clip."));
        return;
      }
      if (!["audio/wav", "audio/x-wav"].includes(file.mimetype.split(";")[0] ?? "")) {
        sendError(response, new ApiError(415, "UNSUPPORTED_FILE", "Send a WAV clip."));
        return;
      }
      const terms = clipTermsSchema.safeParse(request.body?.terms);
      if (!terms.success) {
        sendError(response, new ApiError(400, "VALIDATION_ERROR", "Must-say terms are too long."));
        return;
      }
      let config: ReturnType<typeof requireGroqSttConfig>;
      try {
        config = requireGroqSttConfig();
      } catch (configError) {
        sendError(response, configError instanceof ApiError ? configError : new ApiError(500, "INTERNAL", "Something went wrong."));
        return;
      }
      void transcribeWithGroq(file.buffer, "audio/wav", config, "en", { prompt: terms.data, allowEmpty: true })
        .then((text) => response.json({ text }))
        .catch((clipError: unknown) => {
          sendError(response, clipError instanceof ApiError ? clipError : new ApiError(502, "STT_FAILED", "Groq transcription failed."));
        });
    });
  });

  // A short-lived Deepgram token for one live rehearsal connection (REHEARSAL.md §4.2).
  router.post("/deepgram/token", (request: Request, response: Response) => {
    const clientId = request.header("X-Client-Id")?.trim();
    if (!clientId) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required."));
      return;
    }
    let config: ReturnType<typeof requireDeepgramConfig>;
    try {
      config = requireDeepgramConfig();
    } catch (configError) {
      sendError(response, configError instanceof ApiError ? configError : new ApiError(500, "INTERNAL", "Something went wrong."));
      return;
    }
    if (isRateLimited(`deepgram:${clientId}`, maxDeepgramTokensPerMinute)) {
      sendError(response, new ApiError(429, "RATE_LIMITED", "Too many listening starts. Try again in a minute."));
      return;
    }
    void grantDeepgramToken(config)
      .then((grant) => response.json(grant))
      .catch((grantError: unknown) => {
        sendError(response, grantError instanceof ApiError ? grantError : new ApiError(502, "STT_FAILED", "Deepgram token request failed."));
      });
  });

  // The careful pass (REHEARSAL.md §4.2): the run's recording, relayed once to Deepgram.
  // Nothing is stored or logged: the audio and its words go straight back to the browser.
  const recordingUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxRecordingBytes, files: 1 } });
  router.post("/deepgram/transcribe", (request: Request, response: Response) => {
    const clientId = request.header("X-Client-Id")?.trim();
    if (!clientId) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required."));
      return;
    }
    if (isRateLimited(`deepgram-run:${clientId}`, maxRecordingsPerMinute)) {
      sendError(response, new ApiError(429, "RATE_LIMITED", "Too many runs to score. Try again in a minute."));
      return;
    }
    recordingUpload.single("audio")(request, response, (error: unknown) => {
      if (error) {
        const code = typeof error === "object" && error !== null && "code" in error ? error.code : "";
        sendError(response, code === "LIMIT_FILE_SIZE" ? new ApiError(413, "UPLOAD_TOO_LARGE", "The recording is too long to score.") : uploadError(error));
        return;
      }
      const file = request.file;
      if (!file || file.size === 0) {
        sendError(response, new ApiError(400, "VALIDATION_ERROR", "Add the run's recording."));
        return;
      }
      if (!["audio/wav", "audio/x-wav"].includes(file.mimetype.split(";")[0] ?? "")) {
        sendError(response, new ApiError(415, "UNSUPPORTED_FILE", "Send a WAV recording."));
        return;
      }
      let terms: string[];
      try {
        terms = runTermsSchema.parse(JSON.parse(String(request.body?.terms ?? "[]")));
      } catch {
        sendError(response, new ApiError(400, "VALIDATION_ERROR", "The talk's words must be a list of up to 100 short terms."));
        return;
      }
      let config: ReturnType<typeof requireDeepgramConfig>;
      try {
        config = requireDeepgramConfig();
      } catch (configError) {
        sendError(response, configError instanceof ApiError ? configError : new ApiError(500, "INTERNAL", "Something went wrong."));
        return;
      }
      void transcribeRecording(file.buffer, config, terms)
        .then((words) => response.json({ words }))
        .catch((passError: unknown) => {
          sendError(response, passError instanceof ApiError ? passError : new ApiError(502, "STT_FAILED", "Deepgram transcription failed."));
        });
    });
  });

  return router;
}
