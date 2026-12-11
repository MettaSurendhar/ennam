// The golden-brief eval (docs/AI.md §9): npm run eval:draft -- --model <id> [--case <id>] [--golden <file in eval/>] [--env <path to .env>] [--pause <seconds>]
// --pause (default 20) waits between cases, and a case that hits the rate limit is run again once after 60 s,
// so the eval fits Groq's free tier (8,000 tokens a minute; a draft uses about 2,300 per attempt).
// Runs each case through the same code as POST /generate and writes server/eval/out/<date>-<model>.md.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ApiError } from "../src/lib/errors.js";
import { buildDraftContext, type DraftInput } from "../src/llm/context.js";
import { BadDraftError, runDraft, type DraftResult } from "../src/llm/draft.js";
import { goldenFileSchema, scoreCase, type CaseScore, type GoldenCase } from "../src/llm/evalScore.js";
import { resolveProfile, type TalkProfile } from "../src/llm/profile.js";
import { jsonModeFor, reasoningEffortFor } from "../src/llm/openaiCompatible.js";
import { createPrimaryProvider } from "../src/llm/provider.js";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function option(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

type CaseRun = { goldenCase: GoldenCase; profile: TalkProfile; result: DraftResult | null; error: string | null; seconds: number; score: CaseScore };

async function runCase(goldenCase: GoldenCase, model: string): Promise<CaseRun> {
  const profile = resolveProfile(goldenCase.profile, null);
  const input: DraftInput = {
    brief: goldenCase.brief,
    profile,
    keyTerms: goldenCase.key_terms,
    answers: goldenCase.answers,
    materials: goldenCase.material,
    slideCount: 0,
  };
  const { budget } = buildDraftContext(input);
  const started = Date.now();
  let result: DraftResult | null = null;
  let error: string | null = null;
  try {
    result = await runDraft(createPrimaryProvider(model), input);
  } catch (e) {
    if (e instanceof BadDraftError) error = `${e.code}: ${e.failures.join(" | ")}`;
    else error = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : "Unknown error";
  }
  return { goldenCase, profile, result, error, seconds: (Date.now() - started) / 1000, score: scoreCase(goldenCase, result, budget) };
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const tick = (ok: boolean): string => (ok ? "✓" : "✗");
const list = (items: string[]): string => (items.length ? items.join(", ") : "none");

function summaryLine(run: CaseRun): string {
  const s = run.score;
  const words = run.result ? `${run.result.checks.words}/${run.result.checks.target_words}w` : "no talk";
  return [
    `${run.score.pass ? "PASS" : "FAIL"} ${run.goldenCase.id.padEnd(16)}`,
    `schema ${tick(s.schema)}`, `length ${tick(s.withinLength)} ${words}`,
    `must-say ${tick(s.mustSayMissing.length === 0)}`, `forbidden ${tick(s.forbiddenFound.length === 0)}`,
    `hook/close ${tick(s.hookAndClose)}`, `numbers flagged ${s.unverifiedNumbers.length}`, `names flagged ${s.unverifiedNames.length}`,
    `attempts ${run.result?.attempts ?? "-"}`, `${run.seconds.toFixed(1)}s`,
    ...(run.error ? [run.error] : []),
  ].join(" · ");
}

function caseReport(run: CaseRun): string {
  const s = run.score;
  const lines = [
    `## ${run.goldenCase.id}: ${run.goldenCase.title}`,
    "",
    `**Profile:** ${run.profile.talk_type} · ${run.profile.audience} · ${run.profile.jargon} · ${run.profile.level} · ${run.profile.target_seconds} s · hook ${run.profile.hook_style}`,
    "",
    `**Checks:** schema ${tick(s.schema)} · length ${tick(s.withinLength)}${run.result ? ` (${run.result.checks.words} words, target ${run.result.checks.target_words})` : ""} · hook and close ${tick(s.hookAndClose)} · attempts ${run.result?.attempts ?? "-"} · ${run.seconds.toFixed(1)} s`,
    `- Must-say missing: ${list(s.mustSayMissing)}`,
    `- Forbidden found: ${list(s.forbiddenFound)}`,
    `- Soft-avoid found (warning): ${list(s.softAvoidFound)}`,
    `- Numbers the guard flagged: ${list(s.unverifiedNumbers)}`,
    `- Names the guard flagged: ${list(s.unverifiedNames)}`,
    `- Asks for missing facts: ${s.asksForFacts ? "yes" : "no"}${run.goldenCase.expect.thin_sources ? " (required: thin sources)" : ""}`,
    `- Expected: ${run.goldenCase.expect.notes}`,
    "",
  ];
  if (run.error) lines.push(`**Error:** ${run.error}`, "");
  if (run.result) {
    const { flow } = run.result;
    lines.push(`### ${flow.title}`, "");
    flow.segments.forEach((seg, i) => {
      lines.push(`**${i + 1}. ${seg.role ?? seg.kind} · ${seg.title}** (${seg.delivery.pace}; ${seg.delivery.cue})`, "", seg.text, "");
    });
    if (flow.flags.length) lines.push("**Flags**", "", ...flow.flags.map((f) => `- ${f.segment_id}: ${f.note}${f.quote ? ` "${f.quote}"` : ""}`), "");
    if (flow.questions.length) lines.push("**Questions**", "", ...flow.questions.map((q) => `- ${q}`), "");
  }
  lines.push(
    "**Rubric** (1–5, read the talk aloud once)",
    "",
    "| Faithful | Fits the audience | Sounds spoken | Structure | Marks help |",
    "|---|---|---|---|---|",
    "|  |  |  |  |  |",
    "",
  );
  return lines.join("\n");
}

async function main(): Promise<void> {
  const envFile = path.resolve(serverDir, option("env") ?? "../.env");
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
  // Evals use their own key when one is set, so they don't spend the running app's daily quota.
  const evalKey = process.env.EVAL_LLM_API_KEY?.trim();
  if (evalKey) process.env.LLM_API_KEY = evalKey;
  const model = option("model") ?? process.env.LLM_MODEL?.trim();
  if (!model) throw new Error("Give a model: npm run eval:draft -- --model <id>");

  const golden = goldenFileSchema.parse(JSON.parse(fs.readFileSync(path.join(serverDir, "eval", path.basename(option("golden") ?? "golden-briefs.json")), "utf8")));
  const only = option("case");
  const cases = golden.cases.filter((c) => !only || c.id === only);

  const pauseMs = Number(option("pause") ?? "20") * 1000;
  const runs: CaseRun[] = [];
  for (const [i, goldenCase] of cases.entries()) {
    if (i > 0) await sleep(pauseMs);
    let run = await runCase(goldenCase, model);
    if (run.error?.includes("HTTP 429")) {
      console.log(`${goldenCase.id}: rate limited, trying again in 60 s`);
      await sleep(60000);
      run = await runCase(goldenCase, model);
    }
    console.log(summaryLine(run));
    runs.push(run);
  }

  const passed = runs.filter((r) => r.score.pass).length;
  const count = (f: (r: CaseRun) => boolean): string => `${runs.filter(f).length}/${runs.length}`;
  const summary = [
    `Model ${model}: ${passed}/${runs.length} cases pass the automatic checks.`,
    `Schema ${count((r) => r.score.schema)} · length ${count((r) => r.score.withinLength)} · must-say ${count((r) => r.score.mustSayMissing.length === 0)} · no forbidden ${count((r) => r.score.forbiddenFound.length === 0)} · numbers flagged ${runs.reduce((n, r) => n + r.score.unverifiedNumbers.length, 0)} · names flagged ${runs.reduce((n, r) => n + r.score.unverifiedNames.length, 0)}`,
    "Pass bar (docs/AI.md §9): all 6 schema · 5/6 length · 5/6 must-say · 0 unflagged invented numbers · Faithful and Fits ≥ 4.0 (rate the report).",
  ];
  console.log(`\n${summary.join("\n")}`);

  const date = new Date().toISOString().slice(0, 10);
  const outDir = path.join(serverDir, "eval", "out");
  fs.mkdirSync(outDir, { recursive: true });
  const jsonMode = jsonModeFor(model, process.env.LLM_JSON_MODE);
  const effort = reasoningEffortFor(model, process.env.LLM_REASONING_EFFORT) ?? "not sent";
  const set = option("golden") ? `-${path.basename(option("golden")!, ".json")}` : "";
  const outFile = path.join(outDir, `${date}-${model.replace(/[^a-z0-9.-]+/gi, "_")}-${jsonMode}${set}.md`);
  const report = [`# Draft eval: ${model}, ${date}`, "", `JSON mode ${jsonMode} · reasoning effort ${effort}`, "", ...summary, "", "```text", ...runs.map(summaryLine), "```", "", ...runs.map(caseReport)].join("\n");
  fs.writeFileSync(outFile, report);
  console.log(`\nReport: ${path.relative(serverDir, outFile)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
