import { createApp } from "./app.js";
import path from "node:path";
import { openDatabase } from "./db/index.js";
import { seedDemoSessions } from "./seed/demoSessions.js";

const port = Number.parseInt(process.env.PORT ?? "3000", 10);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const dataDir = path.resolve(process.env.DATA_DIR ?? "./data");
const db = openDatabase(dataDir);
seedDemoSessions(db, dataDir);
const app = createApp(db, dataDir);
app.listen(port, "0.0.0.0", () => {
  console.log(`Ennam listening on http://0.0.0.0:${port}`);
});
