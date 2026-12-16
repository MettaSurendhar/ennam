import crypto from "node:crypto";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { EnnamDatabase } from "../db/index.js";
import { beat, dontCount, isLeftOut, usageLog, usageSummary } from "../db/repo/visits.js";
import { ApiError, sendError } from "../lib/errors.js";

// The usage log (db/repo/visits.ts): the app's "still here", Home's numbers for everyone, and the log itself for
// whoever has USAGE_KEY.

const beatSchema = z.object({
  active_secs: z.number().min(0).max(120),
  timezone: z.string().max(60).regex(/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/).nullable().catch(null),
  device: z.enum(["phone", "computer"]).nullable().catch(null),
});

const SHOW_FROM = 25;
/** Home shows its numbers only once this many people have used Ennam. */
const showFrom = (): number => {
  const value = Number(process.env.SHOW_USAGE_FROM?.trim() || SHOW_FROM);
  return Number.isInteger(value) && value >= 1 ? value : SHOW_FROM;
};

const MAX_WRONG_KEYS = 10;
const sha = (text: string): Buffer => crypto.createHash("sha256").update(text).digest();

export function createVisitsRouter(db: EnnamDatabase): Router {
  const router = Router();
  let wrong = { count: 0, resetAt: 0 };

  const clientOf = (request: Request): string => {
    const value = request.header("X-Client-Id")?.trim();
    if (!value || value.length > 100) throw new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required.");
    return value;
  };
  const ownerOnly = (request: Request): void => {
    const key = process.env.USAGE_KEY?.trim();
    if (!key) throw new ApiError(503, "KEY_NOT_SET", "Set USAGE_KEY on the server to open the usage log.");
    const now = Date.now();
    if (wrong.resetAt <= now) wrong = { count: 0, resetAt: now + 60_000 };
    if (wrong.count >= MAX_WRONG_KEYS) throw new ApiError(429, "RATE_LIMITED", "Too many wrong keys. Try again in a minute.");
    if (!crypto.timingSafeEqual(sha(request.header("X-Usage-Key")?.trim() ?? ""), sha(key))) {
      wrong.count += 1;
      throw new ApiError(403, "WRONG_KEY", "That isn't the usage key.");
    }
  };
  const answer = (work: (request: Request) => unknown) => (request: Request, response: Response): void => {
    try {
      const body = work(request);
      if (body === undefined) response.status(204).send();
      else response.json(body);
    } catch (error) {
      sendError(response, error instanceof ApiError ? error : new ApiError(500, "INTERNAL", "Something went wrong."));
    }
  };

  router.post("/", answer((request) => {
    const input = beatSchema.safeParse(request.body);
    if (!input.success) throw new ApiError(400, "VALIDATION_ERROR", "The request contains invalid fields.");
    beat(db, clientOf(request), input.data);
  }));

  router.get("/totals", answer(() => {
    const { people, rehearsals, practised_secs: practised } = usageSummary(db);
    return { totals: people >= showFrom() ? { people, rehearsals, practised_secs: practised } : null };
  }));

  router.get("/log", answer((request) => {
    ownerOnly(request);
    return { summary: usageSummary(db), visits: usageLog(db), this_browser_counts: !isLeftOut(db, clientOf(request)), home_shows_from: showFrom() };
  }));

  router.post("/leave-out", answer((request) => {
    ownerOnly(request);
    dontCount(db, clientOf(request));
  }));

  return router;
}
