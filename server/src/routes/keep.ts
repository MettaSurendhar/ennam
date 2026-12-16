import { Router } from "express";
import type { EnnamDatabase } from "../db/index.js";
import { backupSchema, backupTalk, restoreTalk, wasDeleted } from "../db/repo/backup.js";
import { getSession } from "../db/repo/sessions.js";
import { ApiError, sendError } from "../lib/errors.js";

// Keeping talks safe in the speaker's browser (web/src/keep/): a talk's copy, and giving it back.
export function createKeepRouter(db: EnnamDatabase): Router {
  const router = Router();

  router.get("/:id/backup", (request, response) => {
    const clientId = request.header("X-Client-Id")?.trim();
    const session = clientId ? getSession(db, request.params.id, clientId) : undefined;
    if (!session || session.is_demo === 1 || session.demo_play === 1) {
      sendError(response, new ApiError(404, "NOT_FOUND", "Session not found."));
      return;
    }
    response.json({ talk: backupTalk(db, session.id) });
  });

  router.post("/restore", (request, response) => {
    const clientId = request.header("X-Client-Id")?.trim();
    const talk = backupSchema.safeParse(request.body);
    if (!clientId || !talk.success) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", clientId ? "That copy of the talk can't be read." : "X-Client-Id is required."));
      return;
    }
    if (wasDeleted(db, talk.data.session.id)) {
      sendError(response, new ApiError(410, "DELETED", "That talk was deleted."));
      return;
    }
    let added: boolean;
    try {
      added = restoreTalk(db, clientId, talk.data);
    } catch {
      // Ids that are already used by another talk, or a copy that doesn't hold together.
      sendError(response, new ApiError(409, "VALIDATION_ERROR", "That copy of the talk can't be restored."));
      return;
    }
    if (!added && !getSession(db, talk.data.session.id, clientId)) {
      sendError(response, new ApiError(409, "VALIDATION_ERROR", "That copy of the talk can't be restored."));
      return;
    }
    response.status(added ? 201 : 200).json({ restored: added });
  });

  return router;
}
