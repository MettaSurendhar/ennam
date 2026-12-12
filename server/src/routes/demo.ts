import { Router } from "express";
import type { EnnamDatabase } from "../db/index.js";
import { createDemoPlay } from "../db/repo/sessions.js";
import { ApiError } from "../lib/errors.js";
import { demoPlayScript } from "../demo/demoPlay.js";

// "Watch the demo" (docs/DESIGN.md §5): a fresh talk whose AI answers are replayed, and what the
// demo says into it (the brief, and the spoken fix).
export function createDemoRouter(db: EnnamDatabase): Router {
  const router = Router();
  router.post("/play", (request, response) => {
    const clientId = request.header("X-Client-Id")?.trim();
    if (!clientId) throw new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required.");
    const script = demoPlayScript();
    response.status(201).json({ session: createDemoPlay(db, clientId), brief: script.brief, fix: script.fix });
  });
  return router;
}
