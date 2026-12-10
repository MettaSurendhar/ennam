import { describe, expect, it } from "vitest";
import { addTerm, applyPreset, DEFAULT_PROFILE, PRESETS } from "./profile";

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
  it("adds trimmed terms without duplicates, up to 8", () => {
    expect(addTerm(["QR code"], "  Node.js  ")).toEqual(["QR code", "Node.js"]);
    expect(addTerm(["QR code"], "qr CODE")).toEqual(["QR code"]);
    expect(addTerm(["QR code"], "   ")).toEqual(["QR code"]);
    const eight = Array.from({ length: 8 }, (_, i) => `t${i}`);
    expect(addTerm(eight, "one more")).toEqual(eight);
  });
});
