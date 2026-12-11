import type { RequestHandler, Response } from "express";

/** Sent on every response (ARCHITECTURE.md §9). */
export const securityHeaders: RequestHandler = (_request, response, next) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Permissions-Policy", "microphone=(self)");
  next();
};

/**
 * An uploaded file is someone's data, never a page: if it's opened on its own,
 * the sandbox stops any script in it from running as the app.
 */
export function setAssetHeaders(response: Response, mime: string): void {
  response.setHeader("Content-Type", mime);
  response.setHeader("Content-Security-Policy", "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'");
  response.setHeader("Content-Disposition", "inline");
}
