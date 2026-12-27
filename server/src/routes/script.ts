import { Router } from "express";
import { z } from "zod";
import type { EnnamDatabase } from "../db/index.js";
import { addFlowVersion } from "../db/repo/flows.js";
import { addMessage } from "../db/repo/messages.js";
import { countDone } from "../db/repo/visits.js";
import { createSession, getSession, markTitleByUser } from "../db/repo/sessions.js";
import { ApiError, sendError } from "../lib/errors.js";
import { clampSeconds, MIN_SECONDS } from "../llm/profile.js";
import { ownPartsToFlow, scriptToFlow, scriptToParts, type OwnPart } from "../lib/ownScript.js";

const partSchema = z.object({ title: z.string().max(80), text: z.string().max(5_000) });
// Either a whole script (Paste my script) or the parts as named on "Your talk".
const scriptSchema = z.object({
  text: z.string().trim().min(1).max(20_000).optional(),
  parts: z.array(partSchema).min(1).max(12).optional(),
  title: z.string().trim().max(120).optional(),
}).refine((input) => (input.text === undefined) !== (input.parts === undefined), "Send a script or its parts.");
const splitSchema = z.object({ text: z.string().trim().min(1).max(20_000) });

const asBrief = (parts: readonly OwnPart[]): string => parts.map((p) => p.text.trim()).filter(Boolean).join("\n\n");

// "Paste my script" and "Your talk": a talk made of the speaker's own words, ready to rehearse or hear. No AI,
// so no key and no limit.
export function createScriptRouter(db: EnnamDatabase): Router {
  const router = Router();
  // A pasted script split into parts to edit on "Your talk". Nothing is kept.
  router.post("/script/split", (request, response) => {
    const input = splitSchema.safeParse(request.body);
    if (!input.success) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", "Paste your script first."));
      return;
    }
    const split = scriptToParts(input.data.text);
    if (!split.ok) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", split.message));
      return;
    }
    response.json({ parts: split.parts });
  });
  router.post("/script", (request, response) => {
    const clientId = request.header("X-Client-Id")?.trim();
    const input = scriptSchema.safeParse(request.body);
    if (!clientId || !input.success) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", clientId ? "Paste your script first." : "X-Client-Id is required."));
      return;
    }
    const title = input.data.title || "My script";
    const { text, parts } = input.data;
    const made = parts ? ownPartsToFlow(parts, title) : scriptToFlow(text ?? "", title);
    if (!made.ok) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", made.message));
      return;
    }
    const session = db.transaction(() => {
      // The talk's length for Prepare and for changes, in the steps its choices use.
      const length = clampSeconds(Math.round((made.flow.target_seconds ?? MIN_SECONDS) / 30) * 30);
      const created = createSession(db, clientId, { title, target_seconds: length });
      if (input.data.title) markTitleByUser(db, created.id);
      // Kept as the brief, so a change by voice checks facts against the speaker's own words.
      const brief = addMessage(db, created.id, { role: "user", kind: "transcript", content: parts ? asBrief(parts) : text ?? "", meta: { source: "script", language: "en", duration_ms: 0 } });
      addFlowVersion(db, created.id, JSON.stringify(made.flow), "user", brief.id, { label: parts ? "Your talk" : "Your script" });
      return getSession(db, created.id, clientId)!;
    })();
    countDone(db, clientId, "scripts");
    response.status(201).json(session);
  });
  return router;
}
