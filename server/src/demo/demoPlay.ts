// "Watch the demo" (docs/DESIGN.md §5): a talk that plays itself on the real screens. Its AI answers were
// recorded once from the real model (scripts/demo-record.ts) and are replayed here, through the same
// validators and code checks, so the demo needs no key and no network.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { ApiError } from "../lib/errors.js";
import type { SessionRow } from "../db/repo/sessions.js";
import type { LlmArgs, LlmProvider, LlmUse } from "../llm/index.js";
import { createProvider } from "../llm/provider.js";

export const DEMO_PLAY_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../seed/demo-play.json");

const scriptSchema = z.object({
  brief: z.string().min(1),
  fix: z.object({ segment_id: z.string().regex(/^s\d+$/), instruction: z.string().min(1) }),
  answers: z.record(z.string(), z.array(z.unknown())),
});
export type DemoPlayScript = z.infer<typeof scriptSchema>;

let cached: DemoPlayScript | null = null;
export function demoPlayScript(): DemoPlayScript {
  cached ??= scriptSchema.parse(JSON.parse(fs.readFileSync(DEMO_PLAY_FILE, "utf8")));
  return cached;
}

/** Replays the recorded answers in order, one list per kind of request (understanding, talk, fix). */
export class ScriptedProvider implements LlmProvider {
  private readonly used = new Map<string, number>();
  constructor(private readonly answers: Record<string, unknown[]>) {}
  async generateJson(args: LlmArgs): Promise<unknown> {
    const name = args.jsonSchema?.name ?? "other";
    const list = this.answers[name] ?? [];
    const at = this.used.get(name) ?? 0;
    this.used.set(name, at + 1);
    // A short pause, so the demo shows Ennam thinking.
    await new Promise((resolve) => setTimeout(resolve, 900));
    const answer = list[Math.min(at, list.length - 1)];
    if (answer === undefined) throw new ApiError(502, "LLM_FAILED", "The demo has no answer for this step.");
    return answer;
  }
}

/** A fresh replay for each request: a retry gets the next recorded answer. */
export const demoProvider = (): LlmProvider => new ScriptedProvider(demoPlayScript().answers);

/** The demo's talk replays; every other talk asks the configured AI. */
export const providerFor = (session: SessionRow, use: LlmUse = "draft"): LlmProvider => (session.demo_play === 1 ? demoProvider() : createProvider(use));
