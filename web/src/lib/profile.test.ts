import { describe, expect, it } from "vitest";
import { addTerm, applyPreset, chooseOwnType, DEFAULT_PROFILE, PRESETS, secondsFromMinutes } from "./profile";

describe("profile presets", () => {
  it("lists the five presets of AI.md §3", () => {
    expect(PRESETS.map((p) => p.label)).toEqual(["Seminar", "Project review", "Interview: about me", "Team update", "Client or leadership talk"]);
  });

  it("a preset sets style, level, opening, length and an empty audience", () => {
    expect(applyPreset(DEFAULT_PROFILE, "client_talk")).toMatchObject({
      talk_type: "client_talk", audience: "leadership", jargon: "business", level: "intermediate", hook_style: "fact", target_seconds: 120,
    });
  });

  it("keeps an audience the user typed, but swaps one a preset filled in", () => {
    expect(applyPreset({ ...DEFAULT_PROFILE, audience: "hospital CEO" }, "client_talk").audience).toBe("hospital CEO");
    expect(applyPreset(applyPreset(DEFAULT_PROFILE, "project_review"), "team_update").audience).toBe("my team");
  });
});

describe("must-say terms", () => {
  it("adds trimmed terms without duplicates, up to 12", () => {
    expect(addTerm(["QR code"], "  Node.js  ")).toEqual(["QR code", "Node.js"]);
    expect(addTerm(["QR code"], "qr CODE")).toEqual(["QR code"]);
    expect(addTerm(["QR code"], "   ")).toEqual(["QR code"]);
    const eight = Array.from({ length: 8 }, (_, i) => `t${i}`);
    expect(addTerm(eight, "one more")).toEqual([...eight, "one more"]);
    const twelve = Array.from({ length: 12 }, (_, i) => `t${i}`);
    expect(addTerm(twelve, "one more")).toEqual(twelve);
  });
});

describe("beyond the presets", () => {
  it("takes any length from 1 to 5 minutes, to the nearest 15 seconds", () => {
    expect(secondsFromMinutes(2.5)).toBe(150);
    expect(secondsFromMinutes(1.6)).toBe(90);
    expect(secondsFromMinutes(0.5)).toBe(60);
    expect(secondsFromMinutes(9)).toBe(300);
    expect(secondsFromMinutes(Number.NaN)).toBe(120);
  });

  it("names the talk type in the speaker's words, and a preset clears it", () => {
    const own = chooseOwnType(applyPreset(DEFAULT_PROFILE, "seminar"), "viva answer");
    expect(own).toMatchObject({ talk_type: "other", purpose: "viva answer" });
    expect(applyPreset(own, "project_review")).not.toHaveProperty("purpose");
  });
});
