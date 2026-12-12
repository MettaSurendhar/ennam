// "Watch the demo"'s model voice: Gemini's reading of each line the demo plays, kept with the app
// (src/seed/demo-voice/), so "Hear it" and "Play a model" sound the same with no key. Only the demo's own
// lines are here. They're recorded by running the demo once with DEMO_VOICE_RECORD=1 and a Gemini key.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../seed/demo-voice");
const fileFor = (text: string, slow: readonly string[]): string =>
  path.join(DIR, `${crypto.createHash("sha256").update([text, ...slow].join("\n")).digest("hex").slice(0, 24)}.wav`);

export function demoVoice(text: string, slow: readonly string[]): Buffer | null {
  const file = fileFor(text, slow);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

/** Only while recording the demo (DEMO_VOICE_RECORD=1): the demo's lines are talk text, never anything heard. */
export function keepDemoVoice(text: string, slow: readonly string[], wav: Buffer): void {
  if (process.env.DEMO_VOICE_RECORD !== "1") return;
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(fileFor(text, slow), wav);
}
