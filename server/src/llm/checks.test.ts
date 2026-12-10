import { describe, expect, it } from "vitest";
import { lengthFailure, missingTerms, numberGuard, numbersIn, talkWords } from "./checks.js";
import { budgetFor, PRESETS } from "./profile.js";
import type { Flow } from "./schema.js";

const talkOf = (...texts: string[]): Flow => ({
  title: "Talk",
  language: "en",
  target_seconds: 90,
  segments: texts.map((text, i) => ({
    id: `s${i + 1}`,
    kind: i === 0 ? "opening" : i === texts.length - 1 ? "closing" : "point",
    title: `Part ${i + 1}`,
    text,
    slide_hint: null,
    delivery: { pace: "normal", cue: "Steady." },
  })),
  questions: [],
  flags: [],
});

const KAVYA = "Sixty students vechu oru class la test pannom, ellarukkum one minute kulla mark aayiduchu, proxy zero. Roll call ku anju nimisham waste aagudhu.";

describe("length check (§7.2)", () => {
  const budget = budgetFor(90, PRESETS.project_review.structure);

  it("counts the plain words of every part", () => {
    expect(talkWords(talkOf("A *stressed* word. // Then", "two ~slow words~ / here"))).toBe(8);
  });

  it("passes within ±15% and names the numbers otherwise", () => {
    const words = (n: number) => talkOf(Array.from({ length: n }, () => "word").join(" "));
    expect(lengthFailure(words(195), budget)).toBeNull();
    expect(lengthFailure(words(166), budget)).toBeNull();
    expect(lengthFailure(words(262), budget)).toBe("Your talk has 262 words. It must have about 195 (between 166 and 224). Make each middle part about 31 words.");
  });
});

describe("must-say terms (§7.3)", () => {
  const flow = talkOf("We built it on *Node.js* with MongoDB.", "We tested it with sixty students in one minute.", "The QR-code reads the college ID.");

  it("counts a term when its normalised words appear in order", () => {
    expect(missingTerms(flow, ["Node.js", "MongoDB", "60 students", "one minute", "college ID"])).toEqual([]);
  });

  it("returns the terms that are missing", () => {
    expect(missingTerms(flow, ["QR code", "geo-fencing", "ID college"])).toEqual(["QR code", "geo-fencing", "ID college"]);
  });
});

describe("number guard (§7.4)", () => {
  it("finds numbers as digits with their strict units", () => {
    expect(numbersIn("91% of 60 students paid ₹5 lakh, or $1,200, in 2.5 years")).toEqual([
      { value: "91", unit: "percent" }, { value: "60", unit: null }, { value: "5", unit: "lakh" },
      { value: "1200", unit: "dollars" }, { value: "2.5", unit: null },
    ]);
    expect(numbersIn("sixty five percent")).toEqual([{ value: "65", unit: "percent" }]);
  });

  it("reads Tanglish and Tamil number words in the sources only", () => {
    expect(numbersIn("anju nimisham, arubathu students", { sourceWords: true }).map((n) => n.value)).toEqual(["5", "60"]);
    expect(numbersIn("அறுபது மாணவர்கள், ஐந்து நிமிடம்.", { sourceWords: true }).map((n) => n.value)).toEqual(["60", "5"]);
    expect(numbersIn("anju nimisham")).toEqual([]);
  });

  it("gives a range's unit to both numbers in the sources, across connecting words only", () => {
    expect(numbersIn("EBITDA margin 21-ல இருந்து 19 percent-க்கு", { sourceWords: true })).toEqual([{ value: "21", unit: "percent" }, { value: "19", unit: "percent" }]);
    expect(numbersIn("from 5 to 6 lakh", { sourceWords: true })[0]).toEqual({ value: "5", unit: "lakh" });
    expect(numbersIn("60 students got 91 percent", { sourceWords: true })[0]).toEqual({ value: "60", unit: null });
    expect(numbersIn("from 21 to 19 percent")[0]).toEqual({ value: "21", unit: null });
  });

  it("accepts numbers the brief supports, in any language, and ignores 1", () => {
    const flow = talkOf("Roll call takes *five minutes*.", "We tested it with *60 students*, / all marked in one minute, with zero proxies.", "Thank you.");
    const result = numberGuard(flow, [KAVYA]);
    expect(result.unverified).toEqual([]);
    expect(result.flow.flags).toEqual([]);
  });

  it("never lets 60 students license an invented 60 percent", () => {
    const flow = talkOf("Hook here.", "Accuracy went up by *60 percent* in our test.", "Thank you.");
    const result = numberGuard(flow, [KAVYA]);
    expect(result.unverified).toEqual(["60 percent"]);
    expect(result.flow.flags).toEqual([{
      segment_id: "s2",
      note: "Check this number: I couldn't find 60 percent in what you told me.",
      quote: "Accuracy went up by 60 percent in our test.",
    }]);
  });

  it("flags an invented number in the sentence that holds it", () => {
    const flow = talkOf("Hook here.", "We tested it in a class. Five colleges use it now.", "Thank you.");
    const result = numberGuard(flow, ["We tested it in one class."]);
    expect(result.unverified).toEqual(["5"]);
    expect(result.flow.flags[0]?.quote).toBe("Five colleges use it now.");
  });

  it("doesn't add a second flag when one already quotes the number", () => {
    const flow = { ...talkOf("Hook.", "It saves 80 percent of the time.", "Close."), flags: [{ segment_id: "s2", note: "Reworded.", quote: "saves 80 percent" }] };
    const result = numberGuard(flow, ["It is fast."]);
    expect(result.unverified).toEqual(["80 percent"]);
    expect(result.flow.flags).toHaveLength(1);
  });

  it("checks money units too", () => {
    const flow = talkOf("Hook.", "It costs *5 lakh* rupees.", "Close.");
    expect(numberGuard(flow, ["Budget 5 lakh."]).unverified).toEqual([]);
    expect(numberGuard(flow, ["We have 5 servers."]).unverified).toEqual(["5 lakh"]);
  });
});
