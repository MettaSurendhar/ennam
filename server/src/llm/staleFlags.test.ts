import { describe, expect, it } from "vitest";
import { dropStaleFlags, runFix, type FixInput } from "./fix.js";
import type { LlmArgs, LlmProvider } from "./index.js";
import { budgetFor, PRESETS } from "./profile.js";
import type { Flow } from "./schema.js";

// The developer's screenshot (13 Dec): part 3 was fixed from "React Native" to "React", and part 4 still
// read "three teams", yet both kept their "Check before presenting" flags.
const NATIVE = "Check this name: I couldn't find React Native in what you told me.";

const TEXTS = [
  "Vanakkam judges, I am Metta and I built Ennam.",
  "Speakers who think in Tamil freeze when they present in English.",
  "Ennam works in the browser. It uses React Native for the screens.",
  "It listens while you rehearse and lights up each word you say.",
  "Try Ennam for your next talk.",
];

const talk = (texts: readonly string[] = TEXTS, flags: Flow["flags"] = []): Flow => ({
  title: "Ennam",
  language: "en",
  target_seconds: 60,
  segments: texts.map((text, i) => ({
    id: `s${i + 1}`,
    kind: i === 0 ? "opening" : i === texts.length - 1 ? "closing" : "point",
    title: `Part ${i + 1}`,
    text,
    slide_hint: null,
    delivery: { pace: "normal", cue: "Steady." },
  })),
  questions: [],
  flags,
});

const flagged = (): Flow => talk(TEXTS, [{ segment_id: "s3", note: NATIVE, quote: "It uses React Native for the screens." }]);

class FakeProvider implements LlmProvider {
  constructor(private readonly reply: unknown) {}
  async generateJson(_args: LlmArgs): Promise<unknown> {
    return this.reply;
  }
}

/** The model's answer: part 3 rewritten, with the old flag copied back, as models do. */
function answer(partThree: string): unknown {
  const before = flagged();
  return { flow: { ...talk([...TEXTS.slice(0, 2), partThree, ...TEXTS.slice(3)]), flags: before.flags }, summary: "Part 3 changed.", question: null };
}

const input = (): FixInput => ({
  instruction: "Say React, not React Native",
  segmentId: "s3",
  flow: flagged(),
  brief: "Naan Metta, Ennam build pannen. Browser la work aagum, React use pannen. Tamil la yosikkravanga English la present panna help pannum.",
  answers: [],
  targetSeconds: 60,
  budget: budgetFor(60, PRESETS.interview_about_me.structure),
  sources: [],
  mustSay: [],
});

describe("flags after a fix", () => {
  it("drops a carried-over flag once its quoted words are gone from the part", async () => {
    const result = await runFix(new FakeProvider(answer("Ennam works in any web browser today. It uses React for the screens.")), input());
    expect(result.kind).toBe("changed");
    if (result.kind === "changed") expect(result.flow.flags).toEqual([]);
  });

  it("keeps it while the quoted words are still there", async () => {
    const result = await runFix(new FakeProvider(answer("Ennam runs in any browser. It uses React Native for the screens.")), input());
    expect(result.kind).toBe("changed");
    if (result.kind === "changed") expect(result.flow.flags.map((f) => f.note)).toEqual([NATIVE]);
  });

  it("flags what the new words still need: a name the brief doesn't have", async () => {
    const result = await runFix(new FakeProvider(answer("Ennam works in any web browser today. It uses Flutter for the screens.")), input());
    expect(result.kind).toBe("changed");
    if (result.kind === "changed") expect(result.flow.flags.map((f) => f.note)).toEqual(["Check this name: I couldn't find Flutter in what you told me."]);
  });

  it("leaves flags on parts the fix didn't change, and new flags from the model", () => {
    const before = talk(TEXTS, [{ segment_id: "s4", note: "Check this number: I couldn't find 3 in what you told me.", quote: "three teams" }]);
    const after = talk(TEXTS, [...before.flags, { segment_id: "s3", note: "Is this the framework you used?", quote: "something else" }]);
    expect(dropStaleFlags(before, after, ["s3"]).flags).toEqual(after.flags);
  });
});
