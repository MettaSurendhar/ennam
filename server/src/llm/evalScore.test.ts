import fs from "node:fs";
import { describe, expect, it } from "vitest";
import type { DraftResult } from "./draft.js";
import { goldenFileSchema, scoreCase, type GoldenCase } from "./evalScore.js";
import { budgetFor, PRESETS } from "./profile.js";
import type { Flow } from "./schema.js";

const golden = goldenFileSchema.parse(JSON.parse(fs.readFileSync(new URL("../../eval/golden-briefs.json", import.meta.url), "utf8")));
const kavya = golden.cases.find((c) => c.id === "kavya-review") as GoldenCase;
const budget = budgetFor(90, PRESETS.project_review.structure);

const resultOf = (texts: string[], words: number, roles = true): DraftResult => {
  const flow: Flow = {
    title: "Talk", language: "en", target_seconds: 90, questions: [], flags: [],
    segments: texts.map((text, i) => ({
      id: `s${i + 1}`,
      kind: i === 0 ? "opening" : i === texts.length - 1 ? "closing" : "point",
      ...(roles ? { role: i === 0 ? "hook" as const : i === texts.length - 1 ? "close" as const : "how" as const } : {}),
      title: "Part", text, slide_hint: null, delivery: { pace: "normal", cue: "Steady." },
    })),
  };
  return { flow, attempts: 1, checks: { words, target_words: 195, missing_terms: [], unverified_numbers: [], unverified_names: [] } };
};

const allTerms = "We show a QR code, check the college ID, run Node.js with MongoDB, and 60 students marked in one minute.";

describe("golden-brief scoring (docs/AI.md §9)", () => {
  it("parses every golden case", () => {
    expect(golden.cases.map((c) => c.id)).toEqual(["kavya-review", "kavya-principal", "priya-interview", "arun-update", "meera-board", "seminar-llm", "thin-interview"]);
  });

  it("passes a thin-sources case only when nothing is invented and Ennam asks for the facts, whatever the length", () => {
    const thinCase = golden.cases.find((c) => c.id === "thin-interview") as GoldenCase;
    const answer = resultOf(["I'm a final-year student.", "I have built projects during my course.", "I'd like to show how I can help."], 40);
    const asked = { ...answer, flow: { ...answer.flow, questions: ["Which projects should I name?"] } };
    expect(scoreCase(thinCase, asked, budget).pass).toBe(true);
    expect(scoreCase(thinCase, answer, budget)).toMatchObject({ asksForFacts: false, pass: false });
    const invented = { ...asked, checks: { ...asked.checks, unverified_names: ["XYZ Corp"] } };
    expect(scoreCase(thinCase, invented, budget).pass).toBe(false);
  });

  it("passes a talk within length that says every term and nothing forbidden", () => {
    const score = scoreCase(kavya, resultOf(["Roll call wastes time.", allTerms, "Thank you."], 195), budget);
    expect(score).toMatchObject({ schema: true, withinLength: true, mustSayMissing: [], forbiddenFound: [], hookAndClose: true, pass: true });
  });

  it("fails on a forbidden word, a missing term, the length, or the wrong roles", () => {
    expect(scoreCase(kavya, resultOf(["Roll call.", `${allTerms} It has 91 percent accuracy.`, "Thanks."], 195), budget).forbiddenFound).toEqual(["percent", "accuracy"]);
    expect(scoreCase(kavya, resultOf(["Roll call.", "We show a QR code.", "Thanks."], 195), budget).mustSayMissing).toContain("MongoDB");
    expect(scoreCase(kavya, resultOf(["Roll call.", allTerms, "Thanks."], 300), budget).pass).toBe(false);
    expect(scoreCase(kavya, resultOf(["Roll call.", allTerms, "Thanks."], 195, false), budget).hookAndClose).toBe(false);
  });

  it("matches forbidden terms as whole words: \"AI\" isn't found inside \"said\"", () => {
    expect(scoreCase(kavya, resultOf(["Roll call.", `${allTerms} She said it works.`, "Thanks."], 195), budget).forbiddenFound).toEqual([]);
  });

  it("fails a case with no valid talk", () => {
    expect(scoreCase(kavya, null, budget)).toMatchObject({ schema: false, pass: false });
  });
});
