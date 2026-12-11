import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { goldenFileSchema } from "./evalScore.js";

describe("the Hindi golden briefs (docs/AI.md §9)", () => {
  it("parse, one Hinglish and one in Hindi script", () => {
    const file = goldenFileSchema.parse(JSON.parse(fs.readFileSync(new URL("../../eval/golden-briefs-hindi.json", import.meta.url), "utf8")));
    expect(file.cases.map((c) => c.id)).toEqual(["rohit-update", "sneha-club"]);
    expect(/[ऀ-ॿ]/.test(file.cases[1]!.brief)).toBe(true);
  });
});
