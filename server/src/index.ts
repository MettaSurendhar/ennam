import { createApp } from "./app.js";
import path from "node:path";
import { createMirror, loadFirst } from "./db/hosted/mirror.js";
import { hostedConfig, turso } from "./db/hosted/turso.js";
import { openDatabase } from "./db/index.js";
import { seedDemoSessions } from "./seed/demoSessions.js";

const port = Number.parseInt(process.env.PORT ?? "3000", 10);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const dataDir = path.resolve(process.env.DATA_DIR ?? "./data");
const hosted = hostedConfig();
if (!hosted && process.env.TURSO_DATABASE_URL?.trim()) {
  console.warn("The hosted database isn't used: set TURSO_AUTH_TOKEN too, and a TURSO_DATABASE_URL like libsql://name-you.turso.io. Saving on this server's disk only.");
}
// The hosted database's working copy is a file of its own, so talks already in ennam.db are left alone.
const db = openDatabase(dataDir, hosted ? "ennam-hosted.db" : "ennam.db");
const mirror = hosted ? createMirror(db, turso(hosted)) : null;
if (mirror) await loadFirst(mirror);
seedDemoSessions(db, dataDir);
const app = createApp(db, dataDir, mirror?.state);
mirror?.start();
const server = app.listen(port, "0.0.0.0", () => {
  console.log(`Ennam listening on http://0.0.0.0:${port}`);
});

// The host says it's about to stop (a deploy, or sleep): the last changes reach the hosted database first.
if (mirror) {
  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.once(signal, () => {
      server.close();
      void mirror.stop().finally(() => process.exit(0));
    });
  }
}
