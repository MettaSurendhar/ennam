import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { EnnamDatabase } from "../db/index.js";
import { createSession, deleteSession, duplicateSession, getSession, listSessions, updateSession } from "../db/repo/sessions.js";
import { addMessage, listMessages } from "../db/repo/messages.js";
import { getLatestFlow, listFlowVersions } from "../db/repo/flows.js";
import { listAssets, listSegmentAssets } from "../db/repo/assets.js";
import { addRehearsal, listRehearsals } from "../db/repo/rehearsals.js";
import { ApiError, sendError } from "../lib/errors.js";
import { createId } from "../lib/ids.js";

const createSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  mode: z.enum(["presentation", "post"]).optional(),
  target_seconds: z.number().int().min(60).max(900).optional(),
});

const updateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  target_seconds: z.number().int().min(60).max(900).nullable().optional(),
}).refine((value) => value.title !== undefined || value.target_seconds !== undefined);

const messageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  kind: z.enum(["transcript", "instruction", "flow", "rehearsal", "error", "note"]),
  content: z.string().trim().min(1),
  meta: z.unknown().optional(),
});

const rehearsalSchema = z.object({
  version_id: z.string().uuid(),
  wpm: z.number().int().min(100).max(180),
  duration_ms: z.number().int().min(0),
  target_ms: z.number().int().min(0).nullable(),
  per_segment: z.array(z.object({
    segment_id: z.string().regex(/^s\d+$/),
    ms: z.number().int().min(0),
  })),
});

function clientId(request: Request): string {
  const value = request.header("X-Client-Id")?.trim();
  if (!value) throw new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required.");
  return value;
}

function validate<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError(400, "VALIDATION_ERROR", "The request contains invalid fields.");
  }
  return result.data;
}

export function createSessionsRouter(db: EnnamDatabase, dataDir: string): express.Router {
  const router = express.Router();

  router.get("/", (request, response) => {
    response.json(listSessions(db, clientId(request)));
  });

  router.post("/", (request, response) => {
    const input = validate(createSchema, request.body);
    response.status(201).json(createSession(db, clientId(request), input));
  });

  router.get("/:id", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");

    const latest = getLatestFlow(db, session.id);
    response.json({
      session,
      messages: listMessages(db, session.id),
      latest_flow: latest ? { ...latest, flow: JSON.parse(latest.flow_json) } : null,
      assets: listAssets(db, session.id),
      segment_assets: listSegmentAssets(db, session.id),
      last_rehearsals: listRehearsals(db, session.id).slice(0, 5),
    });
  });

  router.patch("/:id", (request, response) => {
    const browserId = clientId(request);
    const existing = getSession(db, request.params.id, browserId);
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (existing.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");
    const input = validate(updateSchema, request.body);
    response.json(updateSession(db, existing.id, browserId, input));
  });

  router.delete("/:id", (request, response) => {
    const browserId = clientId(request);
    const existing = getSession(db, request.params.id, browserId);
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (existing.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");

    const assets = listAssets(db, existing.id);
    if (!deleteSession(db, existing.id, browserId)) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    for (const asset of assets) {
      const filePath = path.join(dataDir, "uploads", asset.stored_name);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    response.status(204).send();
  });

  router.post("/:id/duplicate", (request, response) => {
    const duplicate = duplicateSession(db, request.params.id, clientId(request), dataDir);
    if (!duplicate) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    response.status(201).json(duplicate);
  });

  router.post("/:id/messages", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");
    response.status(201).json(addMessage(db, session.id, validate(messageSchema, request.body)));
  });

  router.get("/:id/versions", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    response.json(listFlowVersions(db, session.id).map(({ flow_json, ...version }) => version));
  });

  router.post("/:id/versions/:version/restore", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");

    const versionNumber = Number.parseInt(request.params.version, 10);
    const source = db.prepare(`
      SELECT * FROM flow_versions
      WHERE session_id = ? AND version = ?
    `).get(session.id, versionNumber) as { flow_json: string } | undefined;
    if (!source) throw new ApiError(404, "NOT_FOUND", "Flow version not found.");

    const latest = listFlowVersions(db, session.id).at(-1);
    const id = createId();
    db.prepare(`
      INSERT INTO flow_versions (id, session_id, version, flow_json, created_by)
      VALUES (?, ?, ?, ?, 'restore')
    `).run(id, session.id, (latest?.version ?? 0) + 1, source.flow_json);
    db.prepare("UPDATE sessions SET updated_at = datetime('now') WHERE id = ?").run(session.id);
    response.status(201).json(db.prepare("SELECT * FROM flow_versions WHERE id = ?").get(id));
  });

  router.post("/:id/rehearsals", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");

    const input = validate(rehearsalSchema, request.body);
    const version = db.prepare(`
      SELECT id FROM flow_versions
      WHERE id = ? AND session_id = ?
    `).get(input.version_id, session.id);
    if (!version) throw new ApiError(404, "NOT_FOUND", "Flow version not found.");

    response.status(201).json(addRehearsal(db, session.id, input));
  });

  router.use((error: unknown, _request: Request, response: Response, next: NextFunction) => {
    if (error instanceof ApiError) {
      sendError(response, error);
      return;
    }
    next(error);
  });

  return router;
}
