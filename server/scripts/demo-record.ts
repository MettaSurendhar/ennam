// Records the self-playing demo's AI answers (docs/DESIGN.md §5, "Watch the demo"): runs the real
// understand → draft → fix once on the demo brief, with the developer's keys, and saves the model's raw
// answers to src/demo/demoPlay.json. The demo replays them through the same checks, with no keys.
// npm run demo:record -- [--env <path to .env>] [--fix-only]  (--fix-only keeps the recorded understanding and talk)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runDraft } from "../src/llm/draft.js";
import { runFix } from "../src/llm/fix.js";
import type { LlmArgs, LlmProvider } from "../src/llm/index.js";
import { budgetFor, PRESETS } from "../src/llm/profile.js";
import { createProvider } from "../src/llm/provider.js";
import { runUnderstand } from "../src/llm/understand.js";
import { DEMO_PLAY_FILE, demoPlayScript, ScriptedProvider } from "../src/demo/demoPlay.js";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name: string): string | undefined => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : undefined;
};

class Recording implements LlmProvider {
  readonly answers: Record<string, unknown[]> = {};
  constructor(private readonly inner: LlmProvider, private readonly replay: LlmProvider | null) {}
  async generateJson(args: LlmArgs): Promise<unknown> {
    const raw = await (this.replay && args.jsonSchema?.name !== "fix" ? this.replay : this.inner).generateJson(args);
    const name = args.jsonSchema?.name ?? "other";
    (this.answers[name] ??= []).push(raw);
    return raw;
  }
  /** Forgets what a failed step recorded, so a retried step replays cleanly. */
  keep(): () => void {
    const lengths = Object.fromEntries(Object.entries(this.answers).map(([k, v]) => [k, v.length]));
    return () => { for (const [k, v] of Object.entries(this.answers)) v.length = lengths[k] ?? 0; };
  }
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Free tiers limit tokens a minute: wait and try a step again when the provider is busy. */
async function patiently<T>(recording: Recording, step: string, run: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    const rollback = recording.keep();
    try {
      const result = await run();
      console.log(`${step}: done`);
      return result;
    } catch (error) {
      rollback();
      if (attempt >= 5) throw error;
      console.log(`${step}: busy, waiting a minute (try ${attempt})`);
      await wait(60_000);
    }
  }
}

async function main(): Promise<void> {
  const envFile = path.resolve(serverDir, arg("env") ?? "../.env");
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
  // As the eval: its own key when one is set, so recording doesn't spend the running app's daily quota.
  const evalKey = process.env.EVAL_LLM_API_KEY?.trim();
  if (evalKey) process.env.LLM_API_KEY = evalKey;
  const script = demoPlayScript();
  const replay = process.argv.includes("--fix-only") ? new ScriptedProvider(script.answers) : null;
  const provider = new Recording(createProvider(), replay);

  const understood = await patiently(provider, "understand", () => runUnderstand(provider, { brief: script.brief, materials: [] }));
  const draft = await patiently(provider, "draft", () => runDraft(provider, {
    brief: script.brief, profile: understood.profile, keyTerms: understood.key_terms, answers: [], materials: [], slideCount: 0,
  }));
  const fix = await patiently(provider, "fix", () => runFix(provider, {
    instruction: script.fix.instruction, segmentId: script.fix.segment_id, flow: draft.flow, brief: script.brief, answers: [],
    targetSeconds: understood.profile.target_seconds,
    budget: budgetFor(understood.profile.target_seconds, PRESETS[understood.profile.talk_type].structure),
    sources: [...understood.key_terms, understood.profile.audience, understood.profile.speaker_role, understood.profile.field],
    mustSay: understood.key_terms,
  }));
  if (fix.kind !== "changed") throw new Error(`The fix asked instead: ${fix.ask}`);

  const out = { ...script, answers: provider.answers };
  fs.writeFileSync(DEMO_PLAY_FILE, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`Saved ${DEMO_PLAY_FILE}`);
  console.log(`Title: ${understood.title}; ${draft.flow.segments.length} parts; fix changed ${fix.changed.join(", ")}`);
  for (const s of fix.flow.segments) console.log(`${s.id} ${s.kind}: ${s.text.slice(0, 120)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
