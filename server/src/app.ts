import express, { type ErrorRequestHandler } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readProviderConfig } from "./config.js";

export function createApp(): express.Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_request, response) => {
    const providers = readProviderConfig();
    response.json({
      ok: true,
      version: "0.1.0",
      llm: { configured: providers.llmConfigured },
      wispr: { configured: providers.wisprConfigured },
    });
  });

  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const webDist = path.resolve(moduleDir, "../../web/dist");
  app.use(express.static(webDist, { index: "index.html" }));
  app.get("*", (_request, response) => {
    response.sendFile(path.join(webDist, "index.html"));
  });

  const errorHandler: ErrorRequestHandler = (_error, _request, response, _next) => {
    response.status(500).json({
      error: { code: "INTERNAL", message: "Something went wrong." },
    });
  };
  app.use(errorHandler);

  return app;
}
