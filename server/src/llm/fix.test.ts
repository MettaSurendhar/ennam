import { describe, expect, it } from "vitest";
import { ApiError } from "../lib/errors.js";
import { COULD_NOT, runFix, type FixInput } from "./fix.js";
import type { LlmArgs, LlmProvider } from "./index.js";
import { budgetFor, PRESETS } from "./profile.js";
import type { Flow } from "./schema.js";
import { applyScope, changedIds, resolveTargets, WHICH_PART } from "./scope.js";

const TEXTS = [
  "Hi, I am Priya, a final year student who builds backend systems.",
  "In my internship at Zoho I built a *file tagging* service for the support team.",
  "I also led a team of four in a college hackathon and we won the second prize.",
  "Recently I built Janus, a Chrome extension that converts PromQL queries.",
  "My mix of engineering and teamwork makes me ready to help here.",
];
const TITLES = ["Opening", "Internship Story", "Hackathon", "Recent Projects", "Closing"];

const talk = (): Flow => ({
  title: "About me",
  language: "en",
  target_seconds: 60,
  segments: TEXTS.map((text, i) => ({
    id: `s${i + 1}`,
    kind: i === 0 ? "opening" : i === TEXTS.length - 1 ? "closing" : "point",
    role: i === 0 ? "hook" : i === TEXTS.length - 1 ? "close" : "story",
    title: TITLES[i]!,
    text,
    slide_hint: null,
    delivery: { pace: "normal", cue: "Steady." },
  })),
  questions: [],
  flags: [],
});

/** The model's answer: the current talk with some parts' text replaced. */
function answer(texts: Record<string, string>, extra: Partial<{ summary: string; question: string | null }> = {}): unknown {
  const flow = talk();
  return {
    flow: { ...flow, segments: flow.segments.map((s) => ({ ...s, text: texts[s.id] ?? s.text })) },
    summary: "The closing now mentions learning.",
    question: null,
    ...extra,
  };
}

class FakeProvider implements LlmProvider {
  calls: LlmArgs[] = [];
  constructor(private readonly replies: (unknown | Error)[]) {}
  async generateJson(args: LlmArgs): Promise<unknown> {
    this.calls.push(args);
    const reply = this.replies[this.calls.length - 1];
    if (reply instanceof Error) throw reply;
    return reply;
  }
}

const input = (instruction: string, segmentId: string | null = null): FixInput => ({
  instruction,
  segmentId,
  flow: talk(),
  brief: "Naan Priya, final year. Zoho la internship, file tagging service pannen. Hackathon second prize, team of four. Janus nu oru Chrome extension.",
  answers: [],
  targetSeconds: 60,
  budget: budgetFor(60, PRESETS.interview_about_me.structure),
  sources: [],
  mustSay: [],
});

describe("resolveTargets (AI.md §7.5)", () => {
  const flow = talk();
  it("takes the part the speaker picked", () => {
    expect(resolveTargets("anything", flow, "s3")).toEqual({ kind: "parts", ids: ["s3"] });
  });
  it("finds the opening and the closing in English, Tanglish and Tamil", () => {
    expect(resolveTargets("Opening-la oru question kelunga", flow, null)).toEqual({ kind: "parts", ids: ["s1"] });
    expect(resolveTargets("mudivu konjam strong-a", flow, null)).toEqual({ kind: "parts", ids: ["s5"] });
    expect(resolveTargets("முடிவு மாற்று", flow, null)).toEqual({ kind: "parts", ids: ["s5"] });
  });
  it("finds numbered parts and parts named by title", () => {
    expect(resolveTargets("in part 3 say we won", flow, null)).toEqual({ kind: "parts", ids: ["s3"] });
    expect(resolveTargets("moonavadhu part la change", flow, null)).toEqual({ kind: "parts", ids: ["s3"] });
    expect(resolveTargets("make the internship story shorter", flow, null)).toEqual({ kind: "parts", ids: ["s2"] });
  });
  it("lets a whole-talk instruction change any part, and asks when it can't tell", () => {
    expect(resolveTargets("Shorter, by 20 seconds", flow, null)).toEqual({ kind: "whole", structure: false });
    expect(resolveTargets("Simpler words", flow, null)).toEqual({ kind: "whole", structure: false });
    expect(resolveTargets("add a part about my hobbies", flow, null)).toEqual({ kind: "whole", structure: true });
    expect(resolveTargets("mention Kafka", flow, null)).toEqual({ kind: "ask" });
  });
});

describe("applyScope and changedIds", () => {
  it("copies every part outside the scope, whatever the model returned", () => {
    const current = talk();
    const proposed = { ...current, segments: current.segments.map((s) => ({ ...s, text: `${s.text} Changed.` })) };
    const next = applyScope(current, proposed, { kind: "parts", ids: ["s1"] });
    expect(next.segments.slice(1)).toEqual(current.segments.slice(1));
    expect(changedIds(current, next)).toEqual(["s1"]);
  });
  it("keeps the id, kind and role of a changed part", () => {
    const current = talk();
    const proposed = { ...current, segments: current.segments.map((s) => (s.id === "s2" ? { ...s, kind: "closing" as const, role: "ask" as const, text: "New words for the internship part here." } : s)) };
    const part = applyScope(current, proposed, { kind: "parts", ids: ["s2"] }).segments[1]!;
    expect([part.id, part.kind, part.role]).toEqual(["s2", "point", "story"]);
  });
});

describe("runFix", () => {
  it("changes only the opening, leaving every other part byte for byte the same (K6 done-when)", async () => {
    const provider = new FakeProvider([answer({
      s1: "What makes a student build backend systems for fun? I am Priya, and that is me.",
      s3: "This part should not change at all.",
    })]);
    const result = await runFix(provider, input("Opening-la oru question kelunga"));
    expect(result.kind).toBe("changed");
    if (result.kind !== "changed") return;
    expect(result.changed).toEqual(["s1"]);
    expect(result.flow.segments.slice(1)).toEqual(talk().segments.slice(1));
    expect(result.summary).toBe("The closing now mentions learning.");
    expect(provider.calls[0]!.jsonSchema?.name).toBe("fix");
    expect(JSON.parse(provider.calls[0]!.user).segment_id).toBe("s1");
  });

  it("asks which part, without calling the model, when the instruction names none", async () => {
    const provider = new FakeProvider([]);
    expect(await runFix(provider, input("mention Kafka"))).toEqual({ kind: "ask", ask: WHICH_PART });
    expect(provider.calls).toHaveLength(0);
  });

  it("passes the model's question back when it changed nothing", async () => {
    const provider = new FakeProvider([answer({}, { question: "What accuracy did you reach?" })]);
    expect(await runFix(provider, input("add our accuracy number", "s4"))).toEqual({ kind: "ask", ask: "What accuracy did you reach?" });
  });

  it("retries once when nothing changed, then asks to say it another way", async () => {
    const provider = new FakeProvider([answer({}), answer({})]);
    expect(await runFix(provider, input("say I am eager to learn", "s5"))).toEqual({ kind: "ask", ask: COULD_NOT });
    expect(provider.calls[1]!.user).toContain("You did not change part 5.");
  });

  it("retries with the failed checks when a part is too long, and keeps the second answer", async () => {
    const long = Array.from({ length: 40 }, () => "learn").join(" ");
    const provider = new FakeProvider([
      answer({ s5: `${long}.` }),
      answer({ s5: "I learn fast, adapt to new tools, and I am eager to grow here." }),
    ]);
    const result = await runFix(provider, input("say I am a good learner and adapt fast", "s5"));
    expect(result.kind).toBe("changed");
    expect(provider.calls[1]!.user).toContain("Part 5 has 40 words; it must have 8 to 35.");
  });

  it("ignores a slip in a part it copies anyway, such as flags given as strings", async () => {
    const reply = answer({ s5: "I learn fast, adapt to new tools, and I am eager to grow here." }) as { flow: Omit<Flow, "flags"> & { flags: unknown } };
    reply.flow.flags = ["not an object"];
    const result = await runFix(new FakeProvider([reply]), input("closing", null));
    expect(result.kind).toBe("changed");
  });

  it("flags a name the speaker never gave, but trusts the instruction's own facts", async () => {
    const provider = new FakeProvider([answer({ s5: "I learn fast with Kafka at Infosys, and I am eager to grow here." })]);
    const result = await runFix(provider, input("closing: say I learnt Kafka", null));
    if (result.kind !== "changed") throw new Error("expected a change");
    expect(result.checks.unverified_names).toEqual(["Infosys"]);
  });

  it("gives LLM_BAD_OUTPUT after two broken answers, and passes provider errors through", async () => {
    await expect(runFix(new FakeProvider([{}, {}]), input("closing"))).rejects.toMatchObject({ code: "LLM_BAD_OUTPUT" });
    const busy = new ApiError(502, "LLM_FAILED", "busy");
    await expect(runFix(new FakeProvider([busy]), input("closing"))).rejects.toBe(busy);
  });
});
