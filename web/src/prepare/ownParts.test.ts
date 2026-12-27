import { describe, expect, it } from "vitest";
import { addPart, fromSplit, isMiddle, MAX_PARTS, movePart, nameOf, removePart, setName, setText, settleName, startParts, talkNote, toSend } from "./ownParts";

const words = (n: number): string => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

describe("Your talk's parts", () => {
  it("starts with an opening, a part and a closing, and adds parts before the closing, up to ten", () => {
    let parts = startParts();
    expect(parts.map((_, i) => nameOf(parts, i))).toEqual(["Opening", "Part 1", "Closing"]);
    parts = addPart(parts);
    expect(parts.map((_, i) => nameOf(parts, i))).toEqual(["Opening", "Part 1", "Part 2", "Closing"]);
    for (let i = 0; i < MAX_PARTS + 2; i += 1) parts = addPart(parts);
    expect(parts).toHaveLength(MAX_PARTS);
  });

  it("keeps a name once typed, and goes back to the name by position when it's cleared", () => {
    let parts = setName(startParts(), 1, "Why it matters");
    parts = addPart(parts);
    expect(parts.map((_, i) => nameOf(parts, i))).toEqual(["Opening", "Why it matters", "Part 2", "Closing"]);
    parts = settleName(setName(parts, 1, "  "), 1);
    expect(nameOf(parts, 1)).toBe("Part 1");
  });

  it("moves and takes out only the parts between the opening and the closing", () => {
    let parts = addPart(setText(startParts(), 1, "first"));
    parts = setText(parts, 2, "second");
    expect(movePart(parts, 1, 1).map((p) => p.text)).toEqual(["", "second", "first", ""]);
    expect(movePart(parts, 1, -1)).toEqual(parts);
    expect(movePart(parts, 0, 1)).toEqual(parts);
    expect(removePart(parts, 0)).toEqual(parts);
    expect(removePart(parts, 1).map((p) => p.text)).toEqual(["", "second", ""]);
    expect(removePart(removePart(parts, 1), 1)).toHaveLength(3);
    expect([0, 1, 2, 3].map((i) => isMiddle(parts, i))).toEqual([false, true, true, false]);
  });

  it("says what's missing until the opening, a part and the closing have words", () => {
    let parts = startParts();
    expect(talkNote(parts)).toMatchObject({ ok: false, text: expect.stringContaining("Write or say each part.") });
    parts = setText(parts, 0, words(25));
    expect(talkNote(parts)).toMatchObject({ ok: false, text: "25 words. Add words to the opening, a part and the closing." });
    parts = setText(setText(parts, 1, "The middle."), 2, "Thank you.");
    expect(talkNote(parts)).toMatchObject({ ok: true, words: 29 });
  });

  it("fills the parts from a pasted script, and sends every part with its name", () => {
    const parts = fromSplit([{ title: "Opening", text: "Hello all." }, { title: "Part 1", text: "The point." }, { title: "Closing", text: "Thanks." }]);
    expect(parts.map((p) => p.title)).toEqual([null, null, null]);
    expect(toSend(setName(parts, 1, " The QR app "))).toEqual([
      { title: "Opening", text: "Hello all." }, { title: "The QR app", text: "The point." }, { title: "Closing", text: "Thanks." },
    ]);
  });
});
