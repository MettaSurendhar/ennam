import { describe, expect, it } from "vitest";
import { budgetFor, cleanText, PRESETS, resolveProfile } from "./profile.js";

describe("talk profile", () => {
  it("fills the defaults when nothing is chosen", () => {
    expect(resolveProfile(undefined, null)).toEqual({
      talk_type: "other", audience: "your audience", speaker_role: "", field: "",
      level: "intermediate", jargon: "plain", target_seconds: 120, hook_style: "auto",
    });
  });

  it("takes the rest from the chosen preset, and keeps what the user set", () => {
    const profile = resolveProfile({ talk_type: "client_talk", audience: "hospital CEO", level: "expert" }, null);
    expect(profile).toMatchObject({ jargon: "business", level: "expert", target_seconds: 120, hook_style: "fact", audience: "hospital CEO" });
  });

  it("uses the session's target, and clamps it to 60–300 seconds", () => {
    expect(resolveProfile({ talk_type: "seminar" }, 90).target_seconds).toBe(90);
    expect(resolveProfile({ target_seconds: 900 }, null).target_seconds).toBe(300);
    expect(resolveProfile({ target_seconds: 20 }, null).target_seconds).toBe(60);
  });

  it("strips control characters and caps free text", () => {
    expect(cleanText("prof\u0000essors\n\n now", 60)).toBe("prof essors now");
    expect(resolveProfile({ audience: "x".repeat(100) }, null).audience).toHaveLength(60);
    expect(resolveProfile({ audience: "   " }, null).audience).toBe("your audience");
  });
});

describe("length budget (docs/AI.md §4)", () => {
  const review = PRESETS.project_review.structure;

  it("matches the table for each band", () => {
    expect(budgetFor(90, review)).toEqual({ targetWords: 195, minWords: 166, maxWords: 224, maxPartWords: 45, maxSentences: 3, parts: 7, partWords: 31, partSentences: 3 });
    expect(budgetFor(60, review)).toMatchObject({ targetWords: 130, minWords: 111, maxWords: 149, parts: 6 });
    expect(budgetFor(91, review)).toMatchObject({ targetWords: 197, minWords: 167, maxPartWords: 60, maxSentences: 4 });
    expect(budgetFor(180, review)).toMatchObject({ targetWords: 390, maxWords: 448, maxPartWords: 60 });
    expect(budgetFor(300, review)).toMatchObject({ targetWords: 650, minWords: 553, maxWords: 747, maxPartWords: 90, maxSentences: 6, parts: 10 });
  });

  it("asks for parts by the formula: 2 + clamp(ceil((words − 40) / (0.8 × maxPartWords)), middle roles, 8)", () => {
    expect([60, 90, 91, 120, 180, 181, 240, 300].map((s) => budgetFor(s, review).parts)).toEqual([6, 7, 6, 7, 10, 7, 9, 10]);
    expect(budgetFor(60, PRESETS.interview_about_me.structure).parts).toBe(5);
    for (let seconds = 60; seconds <= 300; seconds += 5) expect(budgetFor(seconds, review).parts).toBeLessThanOrEqual(10);
  });

  it("gives each middle part a share that adds up to the target, within the part limits", () => {
    expect([60, 90, 120, 180, 300].map((s) => [budgetFor(s, review).partWords, budgetFor(s, review).partSentences])).toEqual([[23, 2], [31, 3], [44, 4], [44, 4], [76, 6]]);
    for (let seconds = 60; seconds <= 300; seconds += 5) {
      const b = budgetFor(seconds, review);
      const planned = 2 * 20 + (b.parts - 2) * b.partWords;
      expect(planned).toBeGreaterThanOrEqual(b.minWords);
      expect(planned).toBeLessThanOrEqual(b.maxWords);
    }
  });

  it("can hold the most words allowed, and the fewest can still fill the parts", () => {
    for (let seconds = 60; seconds <= 300; seconds += 5) {
      const b = budgetFor(seconds, review);
      const most = 2 * 35 + (b.parts - 2) * b.maxPartWords;
      const fewest = 2 * 8 + (b.parts - 2) * 12;
      expect(most).toBeGreaterThanOrEqual(b.maxWords);
      expect(fewest).toBeLessThanOrEqual(b.minWords);
    }
  });
});
