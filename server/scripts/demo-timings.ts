// "Watch the demo" with the developer's own voice: takes a recording (WAV, M4A, MP3, OGG or WebM, as the
// phone or Sound Recorder saves it), gets each word's time from Deepgram, and puts both in web/public/demo/
// for the demo to play. npm run demo:timings -- <brief|fix|run> <recording> [--env <path to .env>] [--add-first <word>]
// The words shown on screen are the script's own (from demo-voice.ps1's text, given with --text or kept
// from the clip's current JSON); Deepgram only gives the times.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { requireDeepgramConfig, transcribeRecording, type HeardWord } from "../src/stt/deepgram.js";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const demoDir = path.resolve(serverDir, "../web/public/demo");
const arg = (name: string): string | undefined => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : undefined;
};

const MIME: Record<string, string> = { ".wav": "audio/wav", ".m4a": "audio/mp4", ".mp4": "audio/mp4", ".mp3": "audio/mpeg", ".mpeg": "audio/mpeg", ".ogg": "audio/ogg", ".webm": "audio/webm", ".aac": "audio/aac" };

/** One time per script word: Deepgram's words, stretched onto the script when the counts differ (Tanglish). */
export function timesFor(tokens: string[], heard: HeardWord[]): HeardWord[] {
  if (!heard.length) throw new Error("Deepgram heard no words in the recording.");
  return tokens.map((word, i) => {
    const at = heard[Math.min(heard.length - 1, Math.floor((i * heard.length) / tokens.length))]!;
    return { word, startMs: at.startMs, endMs: at.endMs };
  });
}

/**
 * For the run, the words the app itself gives Deepgram (deepgramResults.ts vocabulary): the must-say terms,
 * then the talk's words of 4 letters or more, from the talk as the demo's fix leaves it.
 */
function runTerms(): string[] {
  const script = JSON.parse(fs.readFileSync(path.join(serverDir, "src/seed/demo-play.json"), "utf8")) as { answers: { fix: unknown[] } };
  const answer = script.answers.fix.at(-1);
  const flow = (typeof answer === "string" ? JSON.parse(answer) : answer) as { flow: { key_terms?: string[]; segments: { text: string }[] } };
  const words = flow.flow.segments.flatMap((s) => s.text.replace(/[*~/]/g, " ").split(/\s+/));
  const terms = [...(flow.flow.key_terms ?? []), ...words.map((w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "")).filter((w) => w.length >= 4)];
  return [...new Map(terms.map((t) => [t.toLowerCase(), t])).values()].slice(0, 100);
}

async function main(): Promise<void> {
  const [name, file] = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !all[i - 1]?.startsWith("--"));
  if (!name || !["brief", "fix", "run"].includes(name) || !file) throw new Error("Use: npm run demo:timings -- <brief|fix|run> <recording>");
  const envFile = path.resolve(serverDir, arg("env") ?? "../.env");
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
  const metaFile = path.join(demoDir, `${name}.json`);
  const current = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf8")) as { text: string } : null;
  const text = arg("text") ?? current?.text;
  if (!text) throw new Error("Give the script's words with --text.");

  const audio = fs.readFileSync(file);
  const ext = path.extname(file).toLowerCase() || ".wav";
  const heard = await transcribeRecording(audio, requireDeepgramConfig(), name === "run" ? runTerms() : [], MIME[ext] ?? "audio/wav");
  const tokens = text.split(/\s+/).filter(Boolean);
  // The run's words are what was really said (the report checks them against the talk); the brief and the
  // fix show the script's words, since Deepgram writes Tanglish its own way.
  // --add-first <word>: Deepgram can drop a Tamil greeting said first ("Vanakkam"); it goes back in just
  // before the first word heard.
  const first = arg("add-first");
  if (first && heard[0]) heard.unshift({ word: first, startMs: Math.max(0, heard[0].startMs - 400), endMs: heard[0].startMs });
  const words = name === "run" ? heard : timesFor(tokens, heard);
  // Some recorders save MP3 as .mpeg, which browsers and servers take for video.
  const audioName = `${name}${ext === ".mpeg" ? ".mp3" : ext}`;
  for (const old of fs.readdirSync(demoDir)) if (old.startsWith(`${name}.`) && !old.endsWith(".json")) fs.rmSync(path.join(demoDir, old));
  fs.copyFileSync(file, path.join(demoDir, audioName));
  const durationMs = (heard.at(-1)?.endMs ?? 0) + 600;
  fs.writeFileSync(metaFile, JSON.stringify({ text: name === "run" ? heard.map((w) => w.word).join(" ") : text, audio: audioName, durationMs, words }));
  console.log(`${name}: ${words.length} words, about ${Math.round(durationMs / 1000)} s, saved as web/public/demo/${audioName}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
