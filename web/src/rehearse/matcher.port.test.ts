import { describe, expect, it } from "vitest";
import studentTalk from "../../../server/src/seed/student-talk.json";
import { displayState, matchHeard } from "./matcher";
import { heardTokens, similar, soundsAlike } from "./normalize";
import { buildScript, lineStartsOf, parseMarks } from "./script";

// Where the port deliberately differs from docs/reference/listen-engine.js (REHEARSAL.md §6.1).
const segments = studentTalk.flow.segments.map((s) => ({ id: s.id, title: s.title, role: s.role, text: s.text }));
const script = buildScript(segments, studentTalk.flow.key_terms);
const W = script.words;
const lineStarts = lineStartsOf(script);
const plain = (i: number): string => parseMarks(segments[i]!.text).flatMap((t) => ("word" in t ? [t.word] : [])).join(" ");
const red = (heard: string, withLines: boolean): string[] => {
  const r = matchHeard(W, heardTokens(heard), withLines ? { lineStarts } : {});
  return W.filter((_, i) => displayState(r.states, W, i) === "bad").map((w) => w.raw.replace(/[.,]$/, ""));
};

describe("where the port differs from the reference", () => {
  it("a 5-letter word heard with one letter missing is similar (the reference's float bug)", () => {
    expect(similar("bilt", "built")).toBe(true);
    expect(similar("studnt", "student")).toBe(true);
    expect(similar("bit", "built")).toBe(false);
  });

  it("after a skipped line and misheard words, Ennam catches up at the next line's start", () => {
    // Skips "and at the end, the register is still wrong.", ad-libs, then "So we built…" with "built" badly misheard.
    const heard = `${plain(0)} That is proxy attendance. Roll call wastes time in every single class, honestly I mean you know so we bold a cue are code at ten dance app`;
    expect(red(heard, false)).toEqual([]);
    expect(red(heard, true)).toEqual(expect.arrayContaining(["end", "register", "still", "wrong"]));
  });

  it("with a content word, 3 unplaced words are enough to catch up at the next line", () => {
    const heard = `${plain(0)} That is proxy attendance. Roll call wastes time in every single class, so we bold a queue are cod at ten dance up the teacher showed`;
    expect(red(heard, false)).toEqual([]);
    expect(red(heard, true)).toEqual(expect.arrayContaining(["register", "wrong", "built"]));
  });

  it("catching up needs 3 unplaced words first, so one ad-lib word changes nothing", () => {
    const heard = `${plain(0)} That is proxy attendance. Roll call wastes time in every single class, honestly so we`;
    const r = matchHeard(W, heardTokens(heard), { lineStarts });
    expect(r.states.filter((s) => s === "bad")).toHaveLength(0);
  });

  it("reads cleanly through a perfect read either way", () => {
    const all = segments.map((_, i) => plain(i)).join(" ");
    const r = matchHeard(W, heardTokens(all), { lineStarts });
    expect(r.pos).toBe(W.length);
    expect(r.states.includes("bad")).toBe(false);
  });
});

// The developer's real-mic runs of 10 Dec, read properly, with the words the browser actually wrote.
describe("misheard, not missed (swaps and sound-alike words)", () => {
  const port = { lineStarts, soundAlike: true, swaps: true };
  const redWith = (heard: string, options: object): string[] => {
    const r = matchHeard(W, heardTokens(heard), options);
    return W.filter((_, i) => displayState(r.states, W, i) === "bad").map((w) => w.raw.replace(/[.,]$/, ""));
  };
  const run1 = "good morning every class in our college starts with 5 minutes of role call and some students answer for friends who are not even there";
  const run2 = "that is proxy attendants role call waste time in every single class and at the end the resistance is still wrong";
  const run3 = "so we built a QR code attendance app the teacher shows of your code on the screen students can it with their phones and attendance is marked automatically";

  it("words that sound the same match", () => {
    expect(soundsAlike("role", "roll")).toBe(true);
    expect(soundsAlike("rule", "roll")).toBe(true);
    expect(soundsAlike("can", "scan")).toBe(false);
    expect(soundsAlike("teacher", "roll")).toBe(false);
  });

  it("the reference turns these runs red; with the fixes they are all gold", () => {
    const heard = `${run1} ${run2} ${run3}`;
    expect(redWith(heard, { lineStarts })).toEqual(expect.arrayContaining(["roll", "Roll", "register", "QR"]));
    expect(redWith(heard, port)).toEqual([]);
  });

  it("a word left out with nothing heard in its place is still red", () => {
    const heard = `${run1} that is proxy attendance roll call wastes time in every single class and at the end the is still wrong`;
    expect(redWith(heard, port)).toEqual(["register"]);
  });

  it("a whole phrase replaced by other words is still red", () => {
    const heard = `${run1} ${run2} so we made something nice for the college the teacher shows a QR code on the screen`;
    expect(redWith(heard, port)).toEqual(expect.arrayContaining(["built", "QR", "code", "attendance", "app"]));
  });
});
