import express, { type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import path from "node:path";
import { z } from "zod";
import type { EnnamDatabase } from "../db/index.js";
import { addMaterial, deleteMaterial, listMaterials, type MaterialKind } from "../db/repo/materials.js";
import { getSession, type SessionRow } from "../db/repo/sessions.js";
import { ApiError, sendError } from "../lib/errors.js";
import { extractDocx, extractPptx } from "../lib/extract.js";
import { cleanText } from "../llm/profile.js";
import { readImage } from "../llm/vision.js";

// Material (K1, docs/ARCHITECTURE.md §5): the speaker's files, kept as text for the draft.
// PDF, Markdown and text are read in the browser and arrive as JSON; PPTX, DOCX and images are uploaded.
export const MAX_FILES = 3;
export const MAX_FILE_WORDS = 30000; // stored per file; the draft reads at most 6,000 words in all (llm/context.ts)

const textSchema = z.object({
  name: z.string().trim().min(1).max(120),
  kind: z.enum(["pdf", "md", "txt"]),
  text: z.string().min(1).max(400000),
});

const UPLOAD_KINDS: Record<string, MaterialKind> = { ".pptx": "pptx", ".docx": "docx", ".png": "image", ".jpg": "image", ".jpeg": "image", ".webp": "image" };
const IMAGE_MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
const reads = new Map<string, { count: number; resetAt: number }>();

/** Control characters stripped and whitespace tidied, keeping line breaks; capped at MAX_FILE_WORDS. */
export function materialText(raw: string): { text: string; words: number } {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n").map((line) => cleanText(line, Number.MAX_SAFE_INTEGER)).filter(Boolean);
  const words = lines.join(" ").split(" ").filter(Boolean);
  if (words.length <= MAX_FILE_WORDS) return { text: lines.join("\n"), words: words.length };
  return { text: words.slice(0, MAX_FILE_WORDS).join(" "), words: MAX_FILE_WORDS };
}

function rateLimited(clientId: string): boolean {
  const now = Date.now();
  const rate = reads.get(clientId);
  if (!rate || rate.resetAt <= now) {
    reads.set(clientId, { count: 1, resetAt: now + 60000 });
    return false;
  }
  rate.count += 1;
  return rate.count > 10;
}

export function createMaterialsRouter(db: EnnamDatabase): express.Router {
  const router = express.Router({ mergeParams: true });
  const uploadLimitMb = Number.parseInt(process.env.MAX_UPLOAD_MB ?? "15", 10);
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: (Number.isFinite(uploadLimitMb) ? uploadLimitMb : 15) * 1024 * 1024, files: 1 },
  });

  /** The browser's own talk, writable, with room for one more file. */
  const ownedTalk = (request: Request): { session: SessionRow; clientId: string } => {
    const clientId = request.header("X-Client-Id")?.trim();
    if (!clientId) throw new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required.");
    const session = getSession(db, String(request.params.id), clientId);
    if (!session) throw new ApiError(404, "NOT_FOUND", "Session not found.");
    if (session.is_demo === 1) throw new ApiError(403, "READ_ONLY_DEMO", "Demo sessions are read-only.");
    return { session, clientId };
  };
  const roomFor = (session: SessionRow) => {
    if (listMaterials(db, session.id).length >= MAX_FILES) throw new ApiError(409, "VALIDATION_ERROR", `A talk can have ${MAX_FILES} files. Remove one to add another.`);
  };
  const save = (session: SessionRow, name: string, kind: MaterialKind, raw: string) => {
    const { text, words } = materialText(raw);
    if (!words) throw new ApiError(422, "UNSUPPORTED_FILE", "Ennam found no text in this file.");
    return addMaterial(db, session.id, { name: cleanText(name, 120), kind, text, words });
  };

  router.post("/", (request, response, next) => {
    const { session, clientId } = ownedTalk(request);
    roomFor(session);
    if (request.is("application/json")) {
      const input = textSchema.safeParse(request.body);
      if (!input.success) throw new ApiError(400, "VALIDATION_ERROR", "The request contains invalid fields.");
      response.status(201).json({ material: save(session, input.data.name, input.data.kind, input.data.text) });
      return;
    }
    upload.single("file")(request, response, (error: unknown) => {
      if (error) {
        const tooLarge = typeof error === "object" && error !== null && "code" in error && error.code === "LIMIT_FILE_SIZE";
        next(tooLarge ? new ApiError(413, "UPLOAD_TOO_LARGE", "The file is larger than the upload limit.") : new ApiError(415, "UNSUPPORTED_FILE", "The upload is not supported."));
        return;
      }
      const file = request.file;
      const extension = file ? path.extname(file.originalname).toLowerCase() : "";
      const kind = UPLOAD_KINDS[extension];
      if (!file || !kind) {
        next(new ApiError(415, "UNSUPPORTED_FILE", "Add a PDF, PowerPoint, Word, Markdown, text or image file."));
        return;
      }
      if (kind === "image" && rateLimited(clientId)) {
        next(new ApiError(429, "RATE_LIMITED", "Too many images at once. Try again in a minute."));
        return;
      }
      const read = kind === "pptx" ? extractPptx(file.buffer)
        : kind === "docx" ? extractDocx(file.buffer)
        : readImage(file.buffer, IMAGE_MIME[extension] ?? "");
      read
        .then((text) => response.status(201).json({ material: save(session, file.originalname, kind, text) }))
        .catch((readError: unknown) => next(readError instanceof ApiError ? readError : new ApiError(415, "UNSUPPORTED_FILE", "Ennam couldn't read this file.")));
    });
  });

  router.delete("/:materialId", (request, response) => {
    const { session } = ownedTalk(request);
    if (!deleteMaterial(db, session.id, String(request.params.materialId))) throw new ApiError(404, "NOT_FOUND", "File not found.");
    response.status(204).send();
  });

  router.use((error: unknown, _request: Request, response: Response, next: NextFunction) => {
    if (error instanceof ApiError) sendError(response, error);
    else next(error);
  });

  return router;
}
