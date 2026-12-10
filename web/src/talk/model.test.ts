import { describe, expect, it } from "vitest";
import studentTalk from "../../../server/src/seed/student-talk.json";
import type { Flow } from "../api/types";
import { estSecs, fmt, formatMinutes, hasTerm, keyTermsOf, lengthFit, plainText, roleLabel } from "./model";

const flow = studentTalk.flow as unknown as Flow;

describe("talk helpers", () => {
  it("strips the marks to plain words", () => {
    expect(plainText("We tested it with *60 students*. // Every student / was marked in ~under one minute~.")).toBe("We tested it with 60 students. Every student was marked in under one minute.");
  });

  it("labels each part's job, falling back to its kind", () => {
    expect(roleLabel(flow.segments[0]!)).toBe("Hook");
    expect(roleLabel({ ...flow.segments[1]!, role: undefined, kind: "point" })).toBeNull();
    expect(roleLabel({ ...flow.segments[1]!, role: undefined, kind: "closing" })).toBe("Close");
  });

  it("finds must-say terms through the marks and recogniser spellings", () => {
    expect(keyTermsOf(flow)).toContain("Node.js");
    expect(keyTermsOf(flow).every((term) => hasTerm(flow, term))).toBe(true);
    expect(hasTerm(flow, "Firebase")).toBe(false);
  });

  it("estimates length at 130 words a minute and says whether it fits", () => {
    expect(estSecs("one two three four five six seven eight nine ten eleven twelve thirteen")).toBe(6);
    const fit = lengthFit(flow);
    expect(fit.target).toBe(90);
    expect(fit.fits).toBe(Math.abs(fit.secs - 90) / 90 <= 0.15);
    expect(fmt(104)).toBe("1:44");
    expect(formatMinutes(90)).toBe("1.5 min");
  });
});
