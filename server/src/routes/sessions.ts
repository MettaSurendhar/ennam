import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { EnnamDatabase } from "../db/index.js";
import { createSession, deleteSession, duplicateSession, getSession, listSessions, markTitleByUser, setSessionProfile, updateSession } from "../db/repo/sessions.js";
import { addMessage, listMessages } from "../db/repo/messages.js";
import { addFlowVersion, getLatestFlow, listFlowVersions, restoreFlowVersion, undoTarget } from "../db/repo/flows.js";
import { listAssets, listSegmentAssets } from "../db/repo/assets.js";
import { addRehearsal, getRehearsalReport, listRehearsals, rehearsalOut } from "../db/repo/rehearsals.js";

// Runs returned with a talk: enough for the trend's last 5 full runs among practice runs (REHEARSAL.md §9).
const RECENT_RUNS = 20;
import { listMaterials, listMaterialTexts } from "../db/repo/materials.js";
import { ApiError, sendError } from "../lib/errors.js";
import { dismissFlag, editPart, type EditResult } from "../lib/flowEdits.js";
import { markUnmarked } from "../lib/autoMarks.js";
import { flowSchema } from "../llm/schema.js";
import { runFix } from "../llm/fix.js";
import { runDraft } from "../llm/draft.js";
import { budgetFor, PRESETS, profileInputSchema, resolveProfile, type TalkProfile } from "../llm/profile.js";
import { validateFlowOutput } from "../llm/validate.js";
import { providerFor } from "../demo/demoPlay.js";
import { understandingOut } from "./understand.js";
import multer from "multer";
import crypto from "node:crypto";
import { addAsset, deleteAsset, reorderAssets, assignAsset, type AssetRow } from "../db/repo/assets.js";
import JSZip from "jszip";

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

// A run's numbers and script text (REHEARSAL.md §9). Nothing heard is accepted: slips are script
// text, and filler words come from a short fixed list.
const segmentId = z.string().regex(/^s\d+$/);
const fillerWord = z.enum(["um", "umm", "uh", "uhh", "er", "erm", "ah", "hmm", "basically", "actually", "literally"]);
const timeList = z.array(z.number().min(0).max(3_600_000).nullable()).max(5000);

// A run's full report, so it can be opened again on any device (REHEARSAL.md §9.1). It holds the
// talk's words, the score and the delivery numbers. Nothing heard: the review has no "heard" field
// (strict), filler words come from the fixed list, and there's no audio.
const MAX_REPORT_CHARS = 400_000;
const savedReportSchema = z.object({
  v: z.literal(1),
  focus_segment_id: segmentId.nullable(),
  focus_label: z.string().max(200),
  secs: z.number().min(0).max(3600),
  script: z.object({ words: z.array(z.record(z.string(), z.unknown())).max(5000), segs: z.array(z.record(z.string(), z.unknown())).max(50) }).strict(),
  report: z.object({ fillers: z.object({ total: z.number().int().min(0), top: z.array(z.object({ word: fillerWord, count: z.number().int().min(1) })).max(5) }).strict() }).passthrough(),
  delivery: z.object({ pauses: z.array(z.record(z.string(), z.unknown())).max(500), slows: z.array(z.record(z.string(), z.unknown())).max(500) }).strict(),
  review: z.object({
    source: z.enum(["pass", "live"]),
    why: z.string().max(300).optional(),
    times: z.object({ saidAt: timeList, endAt: timeList }).strict(),
    stress: z.array(z.record(z.string(), z.unknown())).max(500).nullable(),
    lines: z.array(z.record(z.string(), z.unknown())).max(500).nullable(),
    pace: z.array(z.record(z.string(), z.unknown())).max(50),
    speechSecs: z.number().min(0).nullable(),
  }).strict().nullable(),
}).strict().refine((r) => JSON.stringify(r).length <= MAX_REPORT_CHARS, "The report is too large.");
const metricsSchema = z.object({
  v: z.literal(2),
  mode: z.enum(["listen", "clock"]),
  sample: z.boolean().optional(),
  focus_segment_id: segmentId.nullable(),
  duration_ms: z.number().int().min(0).max(3_600_000),
  wpm: z.number().int().min(0).max(400).nullable(),
  score: z.number().int().min(0).max(100),
  parts: z.object({ accuracy: z.number().min(0).max(55), key_terms: z.number().min(0).max(15), pace: z.number().min(0).max(15), fluency: z.number().min(0).max(15), timing: z.number().min(0).max(15) }),
  max: z.object({ accuracy: z.number().int().min(0).max(55), key_terms: z.number().int().min(0).max(15) }),
  coverage: z.number().min(0).max(1),
  key_terms: z.array(z.object({ term: z.string().trim().min(1).max(60), said: z.boolean() })).max(12),
  fillers: z.object({
    total: z.number().int().min(0).max(10_000),
    top: z.array(z.object({ word: fillerWord, count: z.number().int().min(1).max(10_000) })).max(5),
  }),
  slips: z.array(z.object({ segment_id: segmentId, text: z.string().max(120) })).max(10),
  per_segment: z.array(z.object({ segment_id: segmentId, said: z.number().int().min(0), total: z.number().int().min(0) })).max(12),
}).strict();

const rehearsalSchema = z.object({
  version_id: z.string().uuid(),
  wpm: z.number().int().min(0).max(400),
  duration_ms: z.number().int().min(0),
  target_ms: z.number().int().min(0).nullable(),
  per_segment: z.array(z.object({
    segment_id: z.string().regex(/^s\d+$/),
    ms: z.number().int().min(0),
  })),
  metrics: metricsSchema.optional(),
  report: savedReportSchema.optional(),
});

const generateSchema = z.object({
  transcript: z.string().trim().min(1).max(30000),
  target_seconds: z.number().int().min(60).max(900).nullable().optional(),
  profile: profileInputSchema.optional(),
  key_terms: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  answers: z.array(z.object({
    question: z.string().trim().min(1).max(300),
    answer: z.string().trim().min(1).max(1000),
  })).max(3).optional(),
  language: z.enum(["ta", "hi", "en"]).optional(),
});

const editPartSchema = z.object({ text: z.string().trim().min(1).max(4000) });
const dismissFlagSchema = z.object({ segment_id: z.string().regex(/^s\d+$/), note: z.string().min(1).max(500) });

const reviseSchema = z.object({
  instruction: z.string().trim().min(1).max(2000),
  segment_id: z.string().regex(/^s\d+$/).nullable().optional(),
});

const assetPatchSchema = z.array(z.object({
  id: z.string().uuid(),
  position: z.number().int().min(0),
  label: z.string().max(120).nullable(),
}));

const assignAssetSchema = z.object({
  asset_id: z.string().uuid().nullable(),
});

const generateRateLimit = new Map<string, { count: number; resetAt: number }>();
const fixRateLimit = new Map<string, { count: number; resetAt: number }>();

/** Counts a call; true once a browser has made more than `limit` in the current minute. */
function rateLimited(limits: Map<string, { count: number; resetAt: number }>, browserId: string, limit: number): boolean {
  const now = Date.now();
  const rate = limits.get(browserId);
  if (!rate || rate.resetAt <= now) {
    limits.set(browserId, { count: 1, resetAt: now + 60000 });
    return false;
  }
  rate.count += 1;
  return rate.count > limit;
}

const briefMetaSchema = z.object({
  key_terms: z.array(z.string()).catch([]),
  answers: z.array(z.object({ question: z.string(), answer: z.string() })).catch([]),
}).partial();

/** The latest brief and what was saved with it, for the Fix call to check facts against. */
function latestBrief(db: EnnamDatabase, sessionId: string): { text: string; keyTerms: string[]; answers: { question: string; answer: string }[] } {
  const brief = listMessages(db, sessionId).filter((m) => m.kind === "transcript").at(-1);
  if (!brief) return { text: "", keyTerms: [], answers: [] };
  const meta = briefMetaSchema.safeParse(brief.meta_json ? JSON.parse(brief.meta_json) : {});
  return { text: brief.content, keyTerms: meta.success ? meta.data.key_terms ?? [] : [], answers: meta.success ? meta.data.answers ?? [] : [] };
}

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
  const uploadLimitMb = Number.parseInt(process.env.MAX_UPLOAD_MB ?? "15", 10);
  const uploadLimitBytes = (Number.isFinite(uploadLimitMb) ? uploadLimitMb : 15) * 1024 * 1024;
  const upload = multer({
    storage: multer.diskStorage({
      destination: path.join(dataDir, "uploads"),
      filename: (_request, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();
        callback(null, `${crypto.randomUUID()}${extension}`);
      },
    }),
    limits: { fileSize: uploadLimitBytes, files: 40 },
    fileFilter: (_request, file, callback) => {
      const allowed = new Set([
        "image/png",
        "image/jpeg",
        "image/webp",
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ]);
      const ext = path.extname(file.originalname).toLowerCase();
      const allowedExt = new Set([".png", ".jpg", ".jpeg", ".webp", ".pdf", ".pptx"]);
      if (allowedExt.has(ext) && (allowed.has(file.mimetype) || ext === ".pdf" || ext === ".pptx")) callback(null, true);
      else callback(new ApiError(415, "UNSUPPORTED_FILE", "Upload a PNG, JPG, WebP, PDF, or PPTX."));
    },
  });

  router.get("/", (request, response) => {
    response.json(listSessions(db, clientId(request)));
  });

  router.post("/", (request, response) => {
    const input = validate(createSchema, request.body);
    const created = createSession(db, clientId(request), input);
    if (input.title !== undefined) markTitleByUser(db, created.id);
    response.status(201).json(getSession(db, created.id, clientId(request)) ?? created);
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
      profile: session.profile_json ? JSON.parse(session.profile_json) as TalkProfile : null,
      understanding: understandingOut(db, session.id),
      materials: listMaterials(db, session.id).map(({ id, name, kind, words }) => ({ id, name, kind, words })),
      assets: listAssets(db, session.id),
      segment_assets: listSegmentAssets(db, session.id),
      last_rehearsals: listRehearsals(db, session.id).slice(0, RECENT_RUNS).map(rehearsalOut),
    });
  });

  router.patch("/:id", (request, response) => {
    const browserId = clientId(request);
    const existing = getSession(db, request.params.id, browserId);
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (existing.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");
    const input = validate(updateSchema, request.body);
    if (input.title !== undefined) markTitleByUser(db, existing.id);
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

  router.post("/:id/assets", (request, response, next) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) {
      next(new ApiError(404, "NOT_FOUND", "Session not found."));
      return;
    }
    if (session.is_demo === 1) {
      next(new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only."));
      return;
    }
    const assetCount = (db.prepare("SELECT COUNT(*) AS count FROM assets WHERE session_id = ?").get(session.id) as { count: number }).count;
    if (assetCount >= 30) {
      next(new ApiError(413, "UPLOAD_TOO_LARGE", "This session already has 30 assets."));
      return;
    }

    upload.array("files", 40)(request, response, async (error: unknown) => {
      if (error) {
        if (typeof error === "object" && error !== null && "code" in error) {
          const code = String((error as { code: string }).code);
          if (code === "LIMIT_FILE_SIZE") {
            sendError(response, new ApiError(413, "UPLOAD_TOO_LARGE", "An uploaded file exceeds the size limit."));
            return;
          }
        }
        if (error instanceof ApiError) sendError(response, error);
        else sendError(response, new ApiError(415, "UNSUPPORTED_FILE", "The upload is not supported."));
      } else {
        const files = request.files;
        if (!Array.isArray(files) || files.length === 0) {
          sendError(response, new ApiError(400, "VALIDATION_ERROR", "Add at least one file."));
          return;
        }
        const created: AssetRow[] = [];
        for (const file of files) {
          if (file.mimetype === "application/vnd.openxmlformats-officedocument.presentationml.presentation" || file.originalname.toLowerCase().endsWith(".pptx")) {
            const zip = await JSZip.loadAsync(fs.readFileSync(path.join(dataDir, "uploads", file.filename)));
            const mediaFiles = Object.values(zip.files).filter((entry) => /^ppt\/media\/[^/]+$/i.test(entry.name) && !entry.dir);
            if (mediaFiles.length === 0) {
              fs.unlinkSync(path.join(dataDir, "uploads", file.filename));
              continue;
            }
            for (const media of mediaFiles) {
              const extension = path.extname(media.name).toLowerCase();
              const mime = extension === ".png" ? "image/png" : extension === ".jpg" || extension === ".jpeg" ? "image/jpeg" : extension === ".webp" ? "image/webp" : "application/octet-stream";
              if (mime === "application/octet-stream") continue;
              const storedName = `${crypto.randomUUID()}${extension}`;
              const bytes = await media.async("nodebuffer");
              fs.writeFileSync(path.join(dataDir, "uploads", storedName), bytes);
              created.push(addAsset(db, session.id, {
                kind: "pptx_image",
                filename: path.basename(media.name),
                storedName,
                mime,
              }));
            }
            fs.unlinkSync(path.join(dataDir, "uploads", file.filename));
          } else {
            created.push(addAsset(db, session.id, {
              kind: file.mimetype === "application/pdf" ? "pdf_page" : "image",
              filename: file.originalname,
              storedName: file.filename,
              mime: file.mimetype,
            }));
          }
        }

        if (created.length === 0) {
          sendError(response, new ApiError(415, "UNSUPPORTED_FILE", "The PPTX contained no supported images."));
          return;
        }

        const latest = getLatestFlow(db, session.id);
        if (latest) {
          const flow = JSON.parse(latest.flow_json) as z.infer<typeof flowSchema>;
          created.forEach((asset, index) => {
            const segment = flow.segments[index];
            if (segment) assignAsset(db, session.id, segment.id, asset.id);
          });
        }
        response.status(201).json(created);
      }
    });
  });

  router.patch("/:id/assets", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");
    reorderAssets(db, session.id, validate(assetPatchSchema, request.body));
    response.json(listAssets(db, session.id));
  });

  router.put("/:id/segments/:segmentId/asset", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");
    const input = validate(assignAssetSchema, request.body);
    if (input.asset_id) {
      const asset = db.prepare("SELECT id FROM assets WHERE id = ? AND session_id = ?").get(input.asset_id, session.id);
      if (!asset) throw new ApiError(404, "NOT_FOUND", "Asset not found.");
    }
    assignAsset(db, session.id, request.params.segmentId, input.asset_id);
    response.json(listSegmentAssets(db, session.id));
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
    // Older versions have no label: a fix's summary was saved as its message; a first draft is "Drafted by Ennam".
    const summaries = new Map(listMessages(db, session.id).filter((m) => m.kind === "flow").map((m) => [m.id, m.content]));
    response.json(listFlowVersions(db, session.id).map(({ flow_json, ...version }) => {
      const message = version.message_id ? summaries.get(version.message_id) : undefined;
      const fromMessage = message && !["Talk created", "Talk revised"].includes(message) ? message : null;
      return { ...version, label: version.label ?? fromMessage };
    }));
  });

  /** One version's talk, to look at before choosing it (Draft's Changes list). Samples too: it only reads. */
  router.get("/:id/versions/:version", (request, response) => {
    const session = getSession(db, request.params.id, clientId(request));
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    const number = Number.parseInt(request.params.version, 10);
    const found = listFlowVersions(db, session.id).find((v) => v.version === number);
    if (!found) throw new ApiError(404, "NOT_FOUND", "Flow version not found.");
    const { flow_json, ...version } = found;
    response.json({ ...version, flow: JSON.parse(flow_json) });
  });

  router.post("/:id/versions/:version/restore", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");

    const restored = restoreFlowVersion(db, session.id, Number.parseInt(request.params.version, 10));
    if (!restored) throw new ApiError(404, "NOT_FOUND", "Flow version not found.");
    response.status(201).json(restored);
  });

  /** Undo (K6): back one step from the version on screen; pressing it again keeps going back. */
  router.post("/:id/undo", (request, response) => {
    const session = getSession(db, request.params.id, clientId(request));
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");
    const target = undoTarget(listFlowVersions(db, session.id));
    if (target === null) throw new ApiError(409, "VALIDATION_ERROR", "There's nothing earlier to go back to.");
    response.status(201).json(restoreFlowVersion(db, session.id, target));
  });

  /** The talk a speaker's own change applies to: their session (not a demo) and its latest version. */
  const ownLatestFlow = (id: string, request: Request): { sessionId: string; flow: z.infer<typeof flowSchema> } => {
    const session = getSession(db, id, clientId(request));
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");
    const latest = getLatestFlow(db, session.id);
    if (!latest) throw new ApiError(404, "NOT_FOUND", "No talk to change.");
    const stored = flowSchema.safeParse(JSON.parse(latest.flow_json));
    if (!stored.success) throw new ApiError(409, "VALIDATION_ERROR", "Ennam can't change this talk's older format. Draft it again from Prepare.");
    return { sessionId: session.id, flow: stored.data };
  };

  const saveOwnChange = (response: Response, sessionId: string, result: EditResult, label: string): void => {
    if (!result.ok) throw new ApiError(400, "VALIDATION_ERROR", result.message);
    const version = addFlowVersion(db, sessionId, JSON.stringify(result.flow), "user", undefined, { label });
    response.status(201).json({ version, flow: result.flow });
  };

  router.put("/:id/segments/:segmentId", (request, response) => {
    const { sessionId, flow } = ownLatestFlow(request.params.id, request);
    const input = validate(editPartSchema, request.body);
    const part = flow.segments.findIndex((s) => s.id === request.params.segmentId) + 1;
    saveOwnChange(response, sessionId, editPart(flow, request.params.segmentId, input.text), `You edited part ${part}`);
  });

  // Practise the flow: parts with no marks (hand edits) get them, in code, as one version Undo can take back.
  router.post("/:id/marks", (request, response) => {
    const { sessionId, flow } = ownLatestFlow(request.params.id, request);
    const result = markUnmarked(flow);
    if (!result.marked.length) { response.json({ version: null, flow, marked: [] }); return; }
    const which = result.marked.length === 1 ? `part ${result.marked[0]}` : `parts ${result.marked.slice(0, -1).join(", ")} and ${result.marked.at(-1)}`;
    const version = addFlowVersion(db, sessionId, JSON.stringify(result.flow), "user", undefined, { label: `Ennam marked ${which} for delivery` });
    response.status(201).json({ version, flow: result.flow, marked: result.marked });
  });

  router.post("/:id/flags/dismiss", (request, response) => {
    const { sessionId, flow } = ownLatestFlow(request.params.id, request);
    const input = validate(dismissFlagSchema, request.body);
    const part = flow.segments.findIndex((s) => s.id === input.segment_id) + 1;
    saveOwnChange(response, sessionId, dismissFlag(flow, input.segment_id, input.note), `You checked a flag in part ${part}`);
  });

  router.post("/:id/generate", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");

    const input = validate(generateSchema, request.body);
    const provider = providerFor(session);

    const now = Date.now();
    const rate = generateRateLimit.get(browserId);
    if (!rate || rate.resetAt <= now) {
      generateRateLimit.set(browserId, { count: 1, resetAt: now + 60000 });
    } else {
      if (rate.count >= 10) throw new ApiError(429, "RATE_LIMITED", "Too many talk generation requests. Try again in a minute.");
      rate.count += 1;
    }

    const requestedSeconds = input.profile?.target_seconds ?? input.target_seconds ?? undefined;
    const profile = resolveProfile({ ...input.profile, target_seconds: requestedSeconds }, session.target_seconds);
    const keyTerms = input.key_terms ?? [];
    const answers = input.answers ?? [];

    const run = async (): Promise<void> => {
      const result = await runDraft(provider, {
        brief: input.transcript,
        profile,
        keyTerms,
        answers,
        materials: listMaterialTexts(db, session.id),
        slideCount: listAssets(db, session.id).length,
      });

      setSessionProfile(db, session.id, profile);
      const transcriptMessage = addMessage(db, session.id, {
        role: "user",
        kind: "transcript",
        content: input.transcript,
        meta: { duration_ms: null, source: "generate", language: input.language, key_terms: keyTerms, answers },
      });
      const flowMessage = addMessage(db, session.id, {
        role: "assistant",
        kind: "flow",
        content: "Talk created",
        meta: { transcript_message_id: transcriptMessage.id },
      });
      const version = addFlowVersion(db, session.id, JSON.stringify(result.flow), "llm", flowMessage.id, { label: "Drafted by Ennam" });
      response.status(201).json({ version, flow: result.flow, message: flowMessage, checks: result.checks });
    };

    void run().catch((error: unknown) => {
      if (error instanceof ApiError) sendError(response, error);
      else sendError(response, new ApiError(500, "INTERNAL", "Something went wrong."));
    });
  });

  router.get("/:id/export", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    const latest = getLatestFlow(db, session.id);
    if (!latest) throw new ApiError(404, "NOT_FOUND", "No flow to export.");

    const flow = JSON.parse(latest.flow_json) as z.infer<typeof flowSchema>;
    const format = String(request.query.format ?? "md").toLowerCase();
    const baseName = session.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "talk";

    if (format === "json") {
      response.setHeader("Content-Type", "application/json");
      response.setHeader("Content-Disposition", `attachment; filename="${baseName}.json"`);
      response.send(JSON.stringify(flow, null, 2));
      return;
    }

    const pauseLabel = (text: string) => text
      .replace(/\*([^*~]+)\*/g, "**$1**")
      .replace(/~([^*~]+)~/g, "_$1_")
      .replace(/\/\//g, " // ")
      .replace(/\//g, " / ");

    if (format === "txt") {
      const lines = [
        flow.title,
        "",
        ...flow.segments.flatMap((segment) => [
          `${segment.title}`,
          pauseLabel(segment.text).replace(/\*\*/g, "").replace(/_/g, ""),
          `Cue: ${segment.delivery.cue}`,
          "",
        ]),
      ];
      response.setHeader("Content-Type", "text/plain");
      response.setHeader("Content-Disposition", `attachment; filename="${baseName}.txt"`);
      response.send(lines.join("\n"));
      return;
    }

    if (format !== "md") throw new ApiError(400, "VALIDATION_ERROR", "Export format must be md, txt, or json.");
    const lines = [
      `# ${flow.title}`,
      "",
      ...flow.segments.flatMap((segment) => [
        `## ${segment.title}`,
        "",
        pauseLabel(segment.text),
        "",
        `**Delivery:** ${segment.delivery.cue}`,
        "",
      ]),
    ];
    if (flow.questions.length > 0) {
      lines.push("## Check these", "", ...flow.questions.map((question) => `- ${question}`), "");
    }
    response.setHeader("Content-Type", "text/markdown");
    response.setHeader("Content-Disposition", `attachment; filename="${baseName}.md"`);
    response.send(lines.join("\n"));
  });

  router.post("/:id/revise", (request, response) => {
    const browserId = clientId(request);
    const session = getSession(db, request.params.id, browserId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");

    const provider = providerFor(session, "fix");
    const input = validate(reviseSchema, request.body);
    const latest = getLatestFlow(db, session.id);
    if (!latest) throw new ApiError(404, "NOT_FOUND", "No flow to revise.");
    const stored = flowSchema.safeParse(JSON.parse(latest.flow_json));
    if (!stored.success) throw new ApiError(409, "VALIDATION_ERROR", "Ennam can't change this talk's older format. Draft it again from Prepare.");
    const currentFlow = stored.data;
    if (input.segment_id && !currentFlow.segments.some((segment) => segment.id === input.segment_id)) {
      throw new ApiError(404, "NOT_FOUND", "Flow segment not found.");
    }
    if (rateLimited(fixRateLimit, browserId, 10)) throw new ApiError(429, "RATE_LIMITED", "Too many changes in a minute. Try again in a minute.");

    const profile = resolveProfile(session.profile_json ? JSON.parse(session.profile_json) as TalkProfile : undefined, session.target_seconds);
    const brief = latestBrief(db, session.id);

    const run = async (): Promise<void> => {
      const result = await runFix(provider, {
        instruction: input.instruction,
        segmentId: input.segment_id ?? null,
        flow: currentFlow,
        brief: brief.text,
        answers: brief.answers,
        targetSeconds: profile.target_seconds,
        budget: budgetFor(profile.target_seconds, PRESETS[profile.talk_type].structure),
        sources: [...listMaterialTexts(db, session.id).map((m) => m.text), ...brief.keyTerms, profile.audience, profile.speaker_role, profile.field],
        mustSay: brief.keyTerms,
      });
      if (result.kind === "ask") {
        response.status(200).json({ ask: result.ask });
        return;
      }
      const instructionMessage = addMessage(db, session.id, {
        role: "user",
        kind: "instruction",
        content: input.instruction,
        meta: { segment_id: input.segment_id ?? null },
      });
      const flowMessage = addMessage(db, session.id, {
        role: "assistant",
        kind: "flow",
        content: result.summary,
        meta: { instruction_message_id: instructionMessage.id, changed_segment_ids: result.changed },
      });
      const version = addFlowVersion(db, session.id, JSON.stringify(result.flow), "llm", flowMessage.id, { label: result.summary });
      response.status(201).json({ version, flow: result.flow, message: flowMessage, summary: result.summary, changed_segment_ids: result.changed, checks: result.checks });
    };

    void run().catch((error: unknown) => {
      if (error instanceof ApiError) sendError(response, error);
      else sendError(response, new ApiError(500, "INTERNAL", "Something went wrong."));
    });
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

    response.status(201).json(rehearsalOut(addRehearsal(db, session.id, input)));
  });

  // A run's saved report, to open it again on this or another device (REHEARSAL.md §9.1).
  router.get("/:id/rehearsals/:rehearsalId/report", (request, response) => {
    const session = getSession(db, request.params.id, clientId(request));
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    const report = getRehearsalReport(db, session.id, request.params.rehearsalId);
    if (report === null) throw new ApiError(404, "NOT_FOUND", "That run has no saved report.");
    response.json({ report });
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
