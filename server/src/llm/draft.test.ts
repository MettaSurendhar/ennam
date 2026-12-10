import { describe, expect, it } from "vitest";
import { ApiError } from "../lib/errors.js";
import type { DraftInput } from "./context.js";
import { runDraft } from "./draft.js";
import type { LlmArgs, LlmProvider } from "./index.js";
import { resolveProfile } from "./profile.js";
import type { Flow } from "./schema.js";

const BRIEF = "Namma project QR code attendance app. Roll call ku anju nimisham waste aagudhu. Sixty students vechu test pannom, ellarukkum one minute kulla mark aayiduchu.";

const input: DraftInput = {
  brief: BRIEF,
  profile: resolveProfile({ talk_type: "project_review", audience: "professors", target_seconds: 60 }, null),
  keyTerms: ["QR code", "60 students"],
  answers: [],
  materials: [],
  slideCount: 0,
};

const filler = (n: number) => Array.from({ length: n }, () => "and then it works").join(" ").split(" ").slice(0, n).join(" ");

/** A valid 60 s talk (about 130 words) whose parts say the given texts. */
function talk(middle: string[]): Flow {
  const texts = ["Roll call takes *five minutes* in every class we teach. // That time is lost.", ...middle, "Attendance in one minute, with no proxies at all. // Thank you."];
  return {
    title: "QR attendance",
    language: "en",
    target_seconds: 60,
    segments: texts.map((text, i) => ({
      id: `s${i + 1}`,
      kind: i === 0 ? "opening" : i === texts.length - 1 ? "closing" : "point",
      role: i === 0 ? "hook" : i === texts.length - 1 ? "close" : "how",
      title: `Part ${i + 1}`,
      text,
      slide_hint: null,
      delivery: { pace: "normal", cue: "Steady." },
    })),
    questions: [],
    flags: [],
  };
}

const good = () => talk([
  `The teacher shows a *QR code* on the screen. ${filler(20)}.`,
  `We tested it with *60 students* in one class. ${filler(20)}.`,
  `Each student scans the code with a phone. ${filler(20)}.`,
  `The app marks attendance by itself right away. ${filler(18)}.`,
]);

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

describe("runDraft", () => {
  it("returns a checked talk on the first attempt", async () => {
    const provider = new FakeProvider([good()]);
    const result = await runDraft(provider, input);
    expect(provider.calls).toHaveLength(1);
    expect(result.attempts).toBe(1);
    expect(result.checks).toEqual({ words: result.checks.words, target_words: 130, missing_terms: [], unverified_numbers: [], unverified_names: [] });
    expect(result.checks.words).toBeGreaterThanOrEqual(111);
    expect(result.flow.key_terms).toEqual(["QR code", "60 students"]);
  });

  it("retries once with every failed check, then accepts a valid talk", async () => {
    const bad = good();
    bad.segments[1]!.text = "Too short.";
    const provider = new FakeProvider([bad, good()]);
    const result = await runDraft(provider, input);
    expect(result.attempts).toBe(2);
    expect(provider.calls[1]?.user).toContain("Your previous answer failed these checks:\n1. Part 2 has 2 words; it must have 12 to 45.");
  });

  it("treats a missing must-say term as hard on the first attempt and soft after", async () => {
    const noTerm = good();
    noTerm.segments[2]!.text = noTerm.segments[2]!.text.replace("*60 students*", "*the class*");
    const provider = new FakeProvider([noTerm, noTerm]);
    const result = await runDraft(provider, input);
    expect(provider.calls[1]?.user).toContain("These must-say terms are missing: 60 students.");
    expect(result.checks.missing_terms).toEqual(["60 students"]);
    expect(result.flow.key_terms).toContain("60 students");
  });

  it("keeps the schema-valid first answer when the retry is broken", async () => {
    const long = good();
    long.segments.splice(4, 0, { ...long.segments[4]!, id: "s5", text: `The phone checks the college ID too. ${filler(22)}.` });
    long.segments.forEach((s, i) => { s.id = `s${i + 1}`; });
    const provider = new FakeProvider([long, { nonsense: true }]);
    const result = await runDraft(provider, input);
    expect(result.attempts).toBe(2);
    expect(result.checks.words).toBeGreaterThan(149);
  });

  it("flags invented numbers instead of hiding them", async () => {
    const invented = good();
    invented.segments[3]!.text = `It cut errors by *80 percent* in our test. ${filler(20)}.`;
    const result = await runDraft(new FakeProvider([invented]), input);
    expect(result.checks.unverified_numbers).toEqual(["80 percent"]);
    expect(result.flow.flags).toContainEqual(expect.objectContaining({ segment_id: "s4", quote: "It cut errors by 80 percent in our test." }));
  });

  it("gives LLM_BAD_OUTPUT after two invalid answers, and passes provider errors through", async () => {
    await expect(runDraft(new FakeProvider([{}, new SyntaxError("bad json")]), input)).rejects.toMatchObject({ code: "LLM_BAD_OUTPUT" });
    const busy = new ApiError(502, "LLM_FAILED", "LLM request failed with HTTP 500.");
    const provider = new FakeProvider([busy]);
    await expect(runDraft(provider, input)).rejects.toBe(busy);
    expect(provider.calls).toHaveLength(1);
  });
});

describe("runDraft with thin sources", () => {
  it("doesn't push a short talk to be longer when the sources hold few facts", async () => {
    const thin: DraftInput = { ...input, brief: "I provided my resume. Tell me about yourself talk venum.", keyTerms: [] };
    const short = talk([`I would like to share where I am now. ${filler(10)}.`]);
    const provider = new FakeProvider([short]);
    const result = await runDraft(provider, thin);
    expect(provider.calls).toHaveLength(1);
    expect(result.checks.words).toBeLessThan(111);
  });
});
