import crypto from "node:crypto";
import fs from "node:fs";
import { expect, it } from "vitest";
import { DEMO_PLAY_FILE } from "./demoPlay.js";

// The always-on front page plays the demo from a recording of this server's answers (web/src/demo/replay.ts).
it("the front page's demo was recorded from the demo this server plays (npm run demo:answers in web)", () => {
  const recorded = JSON.parse(fs.readFileSync(new URL("../../../web/public/demo/api.json", import.meta.url), "utf8")) as { from: string };
  const script = fs.readFileSync(DEMO_PLAY_FILE, "utf8").replace(/\r\n/g, "\n");
  expect(recorded.from).toBe(crypto.createHash("sha256").update(script).digest("hex"));
});
