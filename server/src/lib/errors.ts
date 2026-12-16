import type { Response } from "express";

export type ErrorCode =
  | "KEY_NOT_SET"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "DELETED"
  | "WRONG_KEY"
  | "READ_ONLY_DEMO"
  | "UPLOAD_TOO_LARGE"
  | "UNSUPPORTED_FILE"
  | "RATE_LIMITED"
  | "DAILY_LIMIT"
  | "FREE_AI_USED_UP"
  | "LLM_FAILED"
  | "LLM_BAD_OUTPUT"
  | "PROVIDER_BUSY"
  | "STT_FAILED"
  | "INTERNAL";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export function sendError(response: Response, error: ApiError): void {
  response.status(error.status).json({
    error: { code: error.code, message: error.message },
  });
}
