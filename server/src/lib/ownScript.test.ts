import { describe, expect, it } from "vitest";
import { flowSchema } from "../llm/schema.js";
import { stripMarkup } from "./markup.js";
import { cleanScript, MAX_SCRIPT_WORDS, ownPartsToFlow, scriptToFlow, scriptToParts, splitScript } from "./ownScript.js";

const squash = (text: string): string => text.replace(/\s+/g, " ").trim();
const sentence = (n: number, i: number): string => `${Array.from({ length: n - 1 }, (_, k) => `word${i}x${k}`).join(" ")} end.`;
const talk = (raw: string) => {
  const made = scriptToFlow(raw, "My script");
  if (!made.ok) throw new Error(made.message);
  return made.flow;
};

describe("Paste my script", () => {
  it("keeps every word, in order, and makes a valid talk with marks", () => {
    const script = "Good morning, everyone. How many of you lost time to roll call today?\n\nOur app marks attendance with a QR code. We tested it with 60 students, and it took one minute.\n\nThank you for listening. Please try it in your class.";
    const flow = talk(script);
    expect(flowSchema.safeParse(flow).success).toBe(true);
    expect(flow.segments.map((s) => s.kind)).toEqual(["opening", "point", "closing"]);
    expect(squash(flow.segments.map((s) => stripMarkup(s.text)).join(" "))).toBe(squash(script));
    expect(flow.segments.every((s) => /[*~/]/.test(s.text))).toBe(true);
  });

  it("splits any shape of script into 3 to 10 parts, none empty or too long", () => {
    const shapes = [
      sentence(25, 0), // one sentence
      Array.from({ length: MAX_SCRIPT_WORDS }, (_, i) => `w${i}`).join(" "), // no full stops at all
      Array.from({ length: 30 }, (_, i) => sentence(20, i)).join("\n\n"), // too many paragraphs
      Array.from({ length: 12 }, (_, i) => sentence(30, i)).join(" "), // one paragraph
      `${sentence(5, 1)}\n\n${sentence(200, 2)}\n\n${sentence(5, 3)}`, // one huge part
    ];
    for (const shape of shapes) {
      const parts = splitScript(cleanScript(shape));
      expect(parts.length).toBeGreaterThanOrEqual(3);
      expect(parts.length).toBeLessThanOrEqual(10);
      for (const part of parts) {
        const words = part.split(" ").filter(Boolean).length;
        expect(words).toBeGreaterThan(0);
        expect(words).toBeLessThanOrEqual(150);
      }
      expect(squash(parts.join(" "))).toBe(squash(shape));
      expect(squash(talk(shape).segments.map((s) => stripMarkup(s.text)).join(" "))).toBe(squash(shape));
    }
  });

  it("takes out signs Ennam would read as marks, bullets and headings, not words", () => {
    expect(cleanScript("# Intro\n- We use *TCP/IP* 24/7\n• ~fast~")).toBe("Intro\nWe use TCP IP 24 7\nfast");
  });

  it("doesn't cut a sentence after Dr. or e.g.", () => {
    const parts = splitScript(`${sentence(20, 1)} I work with Dr. Rao on this. ${sentence(20, 2)} ${sentence(20, 3)}`);
    expect(parts.some((p) => p.includes("Dr. Rao"))).toBe(true);
  });

  it("says what's wrong with a script that's too short, too long or not in English letters", () => {
    expect(scriptToFlow("Hello there.", "x")).toMatchObject({ ok: false, message: expect.stringContaining("at least 20 words") });
    expect(scriptToFlow("word ".repeat(MAX_SCRIPT_WORDS + 1), "x")).toMatchObject({ ok: false, message: expect.stringContaining("701 words") });
    expect(scriptToFlow("வணக்கம் எல்லாருக்கும் ".repeat(15), "x")).toMatchObject({ ok: false, message: expect.stringContaining("English") });
  });
});

describe("Your talk", () => {
  const PARTS = [
    { title: "Hook", text: "Good morning, everyone. How many of you lost time to roll call today?" },
    { title: "", text: "Our app marks attendance with a QR code.\nWe tested it with 60 students." },
    { title: "  ", text: "   " },
    { title: "The ask", text: "Thank you for listening. Please try it in your class this week." },
  ];

  it("keeps the speaker's names and words, leaves out empty parts, and names the unnamed", () => {
    const made = ownPartsToFlow(PARTS, "Roll call");
    if (!made.ok) throw new Error(made.message);
    expect(flowSchema.safeParse(made.flow).success).toBe(true);
    expect(made.flow.segments.map((s) => [s.id, s.kind, s.title])).toEqual([["s1", "opening", "Hook"], ["s2", "point", "Part 1"], ["s3", "closing", "The ask"]]);
    expect(squash(made.flow.segments.map((s) => stripMarkup(s.text)).join(" "))).toBe(squash(PARTS.map((p) => p.text).join(" ")));
  });

  it("needs three parts with words, at most ten, and enough English words", () => {
    expect(ownPartsToFlow(PARTS.slice(0, 2), "x")).toMatchObject({ ok: false, message: expect.stringContaining("an opening, at least one part and a closing") });
    expect(ownPartsToFlow(Array.from({ length: 11 }, () => ({ title: "", text: "Some words here." })), "x")).toMatchObject({ ok: false, message: expect.stringContaining("up to 10 parts") });
    expect(ownPartsToFlow([{ title: "", text: "Hi." }, { title: "", text: "Yes." }, { title: "", text: "Bye." }], "x")).toMatchObject({ ok: false, message: expect.stringContaining("at least 20 words") });
  });

  it("splits a pasted script into parts to edit, without marks", () => {
    const split = scriptToParts("Good morning, everyone. How many of you lost time to roll call today?\n\nOur app marks attendance with a *QR code*.\n\nThank you for listening. Please try it in your class.");
    expect(split).toEqual({ ok: true, parts: [
      { title: "Opening", text: "Good morning, everyone. How many of you lost time to roll call today?" },
      { title: "Part 1", text: "Our app marks attendance with a QR code." },
      { title: "Closing", text: "Thank you for listening. Please try it in your class." },
    ] });
    expect(scriptToParts("Too short.")).toMatchObject({ ok: false });
  });
});
