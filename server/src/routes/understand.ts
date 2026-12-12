import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import type { EnnamDatabase } from "../db/index.js";
import { listMaterialTexts } from "../db/repo/materials.js";
import { listMessages } from "../db/repo/messages.js";
import { getSession, setSessionProfile, updateSession, type SessionRow } from "../db/repo/sessions.js";
import { changedSince, getUnderstanding, readingSha, setUnderstanding, type StoredUnderstanding } from "../db/repo/understanding.js";
import { ApiError, sendError } from "../lib/errors.js";
import { providerFor } from "../demo/demoPlay.js";
import { runUnderstand } from "../llm/understand.js";

// Understand (K2, docs/AI.md §6.3): Ennam reads the saved brief and material, proposes the profile, the
// must-say terms and a title, and asks up to 3 questions. The answers are kept with it until the draft.

export const UNTITLED = "Untitled talk";
const PER_MINUTE = 10;
const limits = new Map<string, { count: number; resetAt: number }>();

const answersSchema = z.object({
  answers: z.record(z.string().regex(/^q[1-3]$/), z.string().trim().max(1000)),
  skipped: z.array(z.string().regex(/^q[1-3]$/)).max(3),
});

function rateLimited(clientId: string): boolean {
  const now = Date.now();
  const rate = limits.get(clientId);
  if (!rate || rate.resetAt <= now) {
    limits.set(clientId, { count: 1, resetAt: now + 60000 });
    return false;
  }
  rate.count += 1;
  return rate.count > PER_MINUTE;
}

const latestBriefText = (db: EnnamDatabase, sessionId: string): string =>
  listMessages(db, sessionId).filter((m) => m.kind === "transcript").at(-1)?.content.trim() ?? "";

/**
 * Ennam names the talk itself, without asking: always, unless the speaker named it (created it with a
 * title, or renamed it: `byUser`). Even then, "Untitled talk" or Ennam's own last title can be replaced.
 */
export const mayRename = (current: string, previousByEnnam: string | null, byUser = true): boolean =>
  !byUser || current === UNTITLED || (previousByEnnam !== null && current === previousByEnnam);

/** For the session detail: what was understood, its answers, and whether it's about the brief and files saved now. */
export function understandingOut(db: EnnamDatabase, sessionId: string) {
  const stored = getUnderstanding(db, sessionId);
  if (!stored) return null;
  const { brief_sha: sha, ...rest } = stored;
  const changed = changedSince(sha, latestBriefText(db, sessionId), listMaterialTexts(db, sessionId));
  return { ...rest, current: changed === null, changed };
}

export function createUnderstandRouter(db: EnnamDatabase): express.Router {
  const router = express.Router({ mergeParams: true });

  const ownedTalk = (request: Request): { session: SessionRow; clientId: string } => {
    const clientId = request.header("X-Client-Id")?.trim();
    if (!clientId) throw new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required.");
    const session = getSession(db, String(request.params.id), clientId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");
    return { session, clientId };
  };

  router.post("/understand", (request, response, next) => {
    const { session, clientId } = ownedTalk(request);
    const brief = latestBriefText(db, session.id);
    if (!brief) throw new ApiError(409, "VALIDATION_ERROR", "Save your brief first, then Ennam can read it.");
    const provider = providerFor(session);
    if (rateLimited(clientId)) throw new ApiError(429, "RATE_LIMITED", "Ennam has read a lot in the last minute. Try again in a minute.");

    const materials = listMaterialTexts(db, session.id);
    runUnderstand(provider, { brief, materials })
      .then((result) => {
        const previous = getUnderstanding(db, session.id);
        const titleApplied = result.title !== null && result.title !== session.title && mayRename(session.title, previous?.title ?? null, session.title_by_user === 1);
        if (titleApplied && result.title) updateSession(db, session.id, clientId, { title: result.title });
        setSessionProfile(db, session.id, result.profile);
        setUnderstanding(db, session.id, {
          summary: result.summary, title: result.title, key_terms: result.key_terms, questions: result.questions,
          answers: {}, skipped: [], brief_sha: readingSha(brief, materials),
        });
        response.json({ ...result, title_applied: titleApplied });
      })
      .catch((error: unknown) => next(error instanceof ApiError ? error : new ApiError(500, "INTERNAL", "Something went wrong.")));
  });

  router.put("/understanding/answers", (request, response) => {
    const { session } = ownedTalk(request);
    const input = answersSchema.safeParse(request.body);
    if (!input.success) throw new ApiError(400, "VALIDATION_ERROR", "The request contains invalid fields.");
    const stored = getUnderstanding(db, session.id);
    if (!stored) throw new ApiError(404, "NOT_FOUND", "Ennam hasn't read this brief yet.");
    const asked = new Set(stored.questions.map((q) => q.id));
    const next: StoredUnderstanding = {
      ...stored,
      answers: Object.fromEntries(Object.entries(input.data.answers).filter(([id, answer]) => asked.has(id) && answer)),
      skipped: input.data.skipped.filter((id) => asked.has(id)),
    };
    setUnderstanding(db, session.id, next);
    response.json({ answers: next.answers, skipped: next.skipped });
  });

  router.use((error: unknown, _request: Request, response: Response, next: NextFunction) => {
    if (error instanceof ApiError) sendError(response, error);
    else next(error);
  });

  return router;
}
