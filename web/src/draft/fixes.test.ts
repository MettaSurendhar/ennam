import { describe, expect, it } from "vitest";
import { NO_FIXES, pickPart, ready, removeFix, setText, withoutApplied } from "./fixes";

describe("fixes waiting in the dock", () => {
  it("keeps each part's words when another part is picked", () => {
    let s = pickPart(NO_FIXES, 1);
    s = setText(s, "Don't mention the CAD assistant");
    s = pickPart(s, 3);
    s = setText(s, "End on why I fit");
    expect(s.list).toEqual([{ part: 1, text: "Don't mention the CAD assistant" }, { part: 3, text: "End on why I fit" }]);
    expect(s.active).toBe(1);
    expect(pickPart(s, 1).active).toBe(0);
  });

  it("keeps a whole-talk fix with words, and drops an empty one when a part is picked", () => {
    expect(pickPart(NO_FIXES, 2).list).toEqual([{ part: 2, text: "" }]);
    const typed = setText(NO_FIXES, "Simpler words");
    expect(pickPart(typed, 2).list).toEqual([{ part: null, text: "Simpler words" }, { part: 2, text: "" }]);
  });

  it("removes a chip and keeps the right one active", () => {
    const s = setText(pickPart(setText(pickPart(NO_FIXES, 0), "a"), 2), "b");
    expect(removeFix(s, 0)).toEqual({ list: [{ part: 2, text: "b" }], active: 0 });
    expect(removeFix(removeFix(s, 0), 0)).toEqual(NO_FIXES);
  });

  it("applies the fixes with words, parts in talk order, then the whole talk", () => {
    let s = setText(NO_FIXES, "Simpler words");
    s = setText(pickPart(s, 3), "Shorter");
    s = pickPart(s, 4);
    s = setText(pickPart(s, 1), "A question");
    expect(ready(s)).toEqual([{ part: 1, text: "A question" }, { part: 3, text: "Shorter" }, { part: null, text: "Simpler words" }]);
    const left = withoutApplied(s, ready(s).slice(0, 1));
    expect(left.list.map((f) => f.part)).toEqual([null, 3, 4]);
  });
});
