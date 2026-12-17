import express, { type ErrorRequestHandler } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readProviderConfig } from "./config.js";
import type { MirrorState } from "./db/hosted/mirror.js";
import type { EnnamDatabase } from "./db/index.js";
import { createDemoRouter } from "./routes/demo.js";
import { createKeepRouter } from "./routes/keep.js";
import { createMaterialsRouter } from "./routes/materials.js";
import { createScriptRouter } from "./routes/script.js";
import { createSessionsRouter } from "./routes/sessions.js";
import { createSttRouter } from "./routes/stt.js";
import { createTtsRouter } from "./routes/tts.js";
import { createUnderstandRouter } from "./routes/understand.js";
import { createVisitsRouter } from "./routes/visits.js";
import { ApiError, sendError } from "./lib/errors.js";
import { dailyUse } from "./lib/dailyLimits.js";
import { crossOrigin, frontPage } from "./lib/crossOrigin.js";
import { deleteAsset } from "./db/repo/assets.js";
import { securityHeaders, setAssetHeaders } from "./lib/securityHeaders.js";

export function createApp(db: EnnamDatabase, dataDir: string, storage: () => { hosted: false } | MirrorState = () => ({ hosted: false })): express.Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(securityHeaders);
  app.use("/api", crossOrigin);
  app.use("/api/sessions/restore", express.json({ limit: "6mb" }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_request, response) => {
    const providers = readProviderConfig();
    response.json({
      ok: true,
      version: "0.1.0",
      llm: { configured: providers.llmConfigured, fallbackConfigured: providers.fallbackConfigured, fixKeySeparate: providers.fixKeySeparate },
      stt: { groqConfigured: providers.groqSttConfigured, sttKeySeparate: providers.sttKeySeparate, deepgramConfigured: providers.deepgramConfigured },
      tts: { geminiConfigured: providers.geminiTtsConfigured },
      storage: storage(),
      front_page: frontPage(),
      wispr: { configured: providers.wisprConfigured },
    });
  });

  app.use("/api/stt", createSttRouter());
  app.use("/api/demo", createDemoRouter(db));
  app.get("/api/usage", (request, response) => {
    const browserId = request.header("X-Client-Id")?.trim();
    if (!browserId) sendError(response, new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required."));
    else response.json(dailyUse(db, browserId));
  });
  app.use("/api/visits", createVisitsRouter(db));
  app.use("/api/sessions", createKeepRouter(db));
  app.use("/api/sessions", createScriptRouter(db));
  app.use("/api/sessions/:id/materials", createMaterialsRouter(db));
  app.use("/api/tts", createTtsRouter());
  app.use("/api/sessions/:id", createUnderstandRouter(db));
  app.use("/api/sessions", createSessionsRouter(db, dataDir));

  app.get("/api/assets/:id/file", (request, response) => {
    const browserId = request.header("X-Client-Id")?.trim() ?? request.query.client?.toString().trim();
    if (!browserId) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required."));
      return;
    }

    const asset = db.prepare(`
      SELECT assets.*, sessions.client_id, sessions.is_demo
      FROM assets
      JOIN sessions ON sessions.id = assets.session_id
      WHERE assets.id = ?
    `).get(request.params.id) as {
      stored_name: string;
      mime: string;
      client_id: string | null;
      is_demo: number;
    } | undefined;

    if (!asset || (asset.is_demo !== 1 && asset.client_id !== browserId)) {
      sendError(response, new ApiError(404, "NOT_FOUND", "Asset not found."));
      return;
    }

    const filePath = path.join(dataDir, "uploads", asset.stored_name);
    if (!fs.existsSync(filePath)) {
      sendError(response, new ApiError(404, "NOT_FOUND", "Asset file not found."));
      return;
    }

    setAssetHeaders(response, asset.mime);
    response.sendFile(filePath);
  });

  app.delete("/api/assets/:id", (request, response) => {
    const browserId = request.header("X-Client-Id")?.trim();
    if (!browserId) {
      sendError(response, new ApiError(400, "VALIDATION_ERROR", "X-Client-Id is required."));
      return;
    }
    const asset = db.prepare(`
      SELECT assets.*, sessions.client_id, sessions.is_demo
      FROM assets
      JOIN sessions ON sessions.id = assets.session_id
      WHERE assets.id = ?
    `).get(request.params.id) as {
      session_id: string;
      stored_name: string;
      client_id: string | null;
      is_demo: number;
    } | undefined;
    if (!asset || asset.is_demo === 1 || asset.client_id !== browserId) {
      sendError(response, new ApiError(asset?.is_demo === 1 ? 403 : 404, asset?.is_demo === 1 ? "READ_ONLY_DEMO" : "NOT_FOUND", asset?.is_demo === 1 ? "Demo sessions are read-only." : "Asset not found."));
      return;
    }
    const deleted = deleteAsset(db, request.params.id, asset.session_id);
    if (!deleted) {
      sendError(response, new ApiError(404, "NOT_FOUND", "Asset not found."));
      return;
    }
    const filePath = path.join(dataDir, "uploads", deleted.stored_name);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    response.status(204).send();
  });

  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const webDist = path.resolve(moduleDir, "../../web/dist");
  app.use((request, response, next) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      next();
      return;
    }
    if (!request.headers["accept-encoding"]?.includes("gzip")) {
      next();
      return;
    }

    const requested = request.path === "/" ? "index.html" : request.path.replace(/^\/+/, "");
    let decoded = requested;
    try {
      decoded = decodeURIComponent(requested);
    } catch {
      next();
      return;
    }
    const gzipPath = path.resolve(webDist, `${decoded}.gz`);
    if (!gzipPath.startsWith(`${webDist}${path.sep}`) || !fs.existsSync(gzipPath)) {
      next();
      return;
    }

    const extension = path.extname(decoded).toLowerCase();
    const contentTypes: Record<string, string> = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "application/javascript; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".svg": "image/svg+xml",
    };
    if (contentTypes[extension]) response.setHeader("Content-Type", contentTypes[extension]);
    response.setHeader("Content-Encoding", "gzip");
    response.setHeader("Vary", "Accept-Encoding");
    response.setHeader("Cache-Control", decoded.startsWith("assets/") ? "public, max-age=31536000, immutable" : "no-cache");
    response.sendFile(gzipPath);
  });
  app.use(express.static(webDist, {
    index: "index.html",
    setHeaders: (response, filePath) => {
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      } else {
        response.setHeader("Cache-Control", "no-cache");
      }
    },
  }));
  app.get("*", (_request, response) => {
    response.sendFile(path.join(webDist, "index.html"));
  });

  const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
    console.error("Unhandled request error:", error instanceof Error ? error.message : "Unknown error");
    response.status(500).json({
      error: { code: "INTERNAL", message: "Something went wrong." },
    });
  };
  app.use(errorHandler);

  return app;
}
