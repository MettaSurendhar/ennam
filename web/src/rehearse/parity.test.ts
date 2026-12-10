// The port must behave exactly like docs/reference/listen-engine.js (the reference wins).
// The reference is loaded as text and run as CommonJS, so it stays untouched and no Node types are needed.
import { describe, expect, it } from "vitest";
import referenceSource from "../../../docs/reference/listen-engine.js?raw";
import studentTalk from "../../../server/src/seed/student-talk.json";
import { collectHeard } from "./heard";
import { displayState, matchHeard } from "./matcher";
import { heardTokens, normWord, numberWordsToDigits } from "./normalize";
import { buildScript } from "./script";
import { scoreRun, type ScoreInput } from "./score";
import { SEGMENTS, TERMS, allPlain, plain } from "./testFixtures";
import type { SegmentInput } from "./types";

type Reference = {
  normWord: typeof normWord;
  numberWordsToDigits: typeof numberWordsToDigits;
  heardTokens: typeof heardTokens;
  buildScript: typeof buildScript;
  collectHeard: typeof collectHeard;
  matchHeard: typeof matchHeard;
  displayState: typeof displayState;
  scoreRun: (input: ScoreInput) => ReturnType<typeof scoreRun>;
};

// The one documented fix applied to the in-memory copy (REHEARSAL.md §6.1): the reference's length
// shortcut in similar() loses to floating point, (1 − 0.8) × 5 = 0.9999…. The file itself is untouched.
const SHORTCUT = "(1 - SIM) * longer) return false";
const patchedSource = referenceSource.replace(SHORTCUT, "(1 - SIM) * longer + 1e-9) return false");

function loadReference(): Reference {
  const module = { exports: {} };
  const noRequire = Object.assign(() => { throw new Error("the reference needs nothing outside its self-tests"); }, { main: undefined });
  new Function("module", "exports", "require", patchedSource)(module, module.exports, noRequire);
  return module.exports as Reference;
}

const ref = loadReference();

const qrCase = "So we built a QR code attendance app. The teacher shows a QR code on the screen, students scan it with their phones.";
const kavya: SegmentInput[] = studentTalk.flow.segments.map((s) => ({ id: s.id, title: s.title, role: s.role, text: s.text }));
const kavyaTerms = studentTalk.flow.key_terms;
const kavyaPlain = kavya.map((s) => s.text.replace(/[*~]/g, "").replace(/\s\/\/?\s/g, " ")).join(" ");

const cases: { name: string; segments: SegmentInput[]; terms: string[]; heard: string }[] = [
  { name: "perfect read", segments: SEGMENTS, terms: TERMS, heard: allPlain() },
  { name: "recogniser forms", segments: SEGMENTS, terms: TERMS, heard: `${plain(0)} ${plain(1)} so we built a q r code attendence app the app checks each students college i d before it marks them present it runs on node js and every scan is stored in mongo db we tested it with sixty students in one real class every student was marked in under 1 minute with zero proxy entries` },
  { name: "skipped phrase", segments: SEGMENTS, terms: TERMS, heard: `${plain(0)} ${plain(1)} So we built a QR code attendance app. The app checks each student's college ID before it marks them present. And every scan is stored in MongoDB.` },
  { name: "skipped negation", segments: SEGMENTS, terms: TERMS, heard: "good morning every class in our college starts with five minutes of roll call and some students answer for friends who are even there that is proxy attendance" },
  { name: "fillers", segments: SEGMENTS, terms: TERMS, heard: "good morning um every class basically in our college" },
  { name: "big jump waiting", segments: SEGMENTS, terms: TERMS, heard: "good morning every class in our college starts with five minutes of roll call and some friends" },
  { name: "repair", segments: SEGMENTS, terms: TERMS, heard: "good morning every class in our college starts with five minutes of roll call and some friends who are not even there students answer" },
  { name: "re-read", segments: SEGMENTS, terms: TERMS, heard: `${plain(0)} every class in our college starts with five minutes of roll call ${plain(1)}` },
  { name: "re-sync after ad-lib", segments: SEGMENTS, terms: TERMS, heard: `${plain(0)} honestly nobody likes doing it daily so we built a QR code attendance app` },
  { name: "end of part skipped", segments: SEGMENTS, terms: TERMS, heard: `${plain(0)} That is proxy attendance. Roll call wastes time in every single class, So we built a QR code attendance app` },
  { name: "long skip with filler", segments: SEGMENTS, terms: TERMS, heard: `${plain(0)} ${plain(1)} ${plain(2)} We tested it with 60 students in one real class. with um zero proxy entries` },
  { name: "repeated phrase, real skip", segments: [{ id: "s1", title: "T", text: qrCase }], terms: ["QR code"], heard: "so we built a qr code attendance app qr code on the screen students scan it with their phones" },
  { name: "Kavya: full read", segments: kavya, terms: kavyaTerms, heard: kavyaPlain },
  { name: "Kavya: skips and ad-libs", segments: kavya, terms: kavyaTerms, heard: kavyaPlain.replace(/It runs on Node\.js,?/, "um basically").replace(/Every student/, "you know every student") },
  { name: "Kavya: stops early", segments: kavya, terms: kavyaTerms, heard: kavyaPlain.slice(0, 240) },
];

describe("parity with the reference engine", () => {
  it("patches exactly one line of the reference, in memory", () => {
    expect(referenceSource.split(SHORTCUT)).toHaveLength(2);
    expect(patchedSource).not.toBe(referenceSource);
  });

  it.each(cases)("$name", ({ segments, terms, heard }) => {
    const mine = buildScript(segments, terms);
    expect(mine).toEqual(ref.buildScript(segments, terms));

    const tokens = heardTokens(heard);
    expect(tokens).toEqual(ref.heardTokens(heard));

    const match = matchHeard(mine.words, tokens);
    expect(match).toEqual(ref.matchHeard(mine.words, tokens));
    const shown = mine.words.map((_, i) => displayState(match.states, mine.words, i));
    expect(shown).toEqual(mine.words.map((_, i) => ref.displayState(match.states, mine.words, i)));

    for (const elapsedSec of [8, 30, 75]) {
      const input: ScoreInput = { script: mine, states: match.states, spoken: match.spoken, fillers: match.fillers, elapsedSec, targetSec: 60, keyTerms: terms, lang: "ta", prevScore: 52, audience: "Professors" };
      expect(scoreRun(input)).toEqual(ref.scoreRun(input));
      expect(scoreRun({ ...input, targetSec: null, focus: true, lang: "en", prevScore: null })).toEqual(ref.scoreRun({ ...input, targetSec: null, focus: true, lang: "en", prevScore: null }));
    }
  });

  it("normalises words and spoken numbers the same way", () => {
    const samples = ["Node.js", "student's", "Sixty", "sixty-five", "geo-fencing", "constructor", "Café", "don't", "₹500", "MongoDB."];
    expect(samples.map(normWord)).toEqual(samples.map(ref.normWord));
    const phrases = ["four hundred and twelve", "two thousand five hundred", "twenty twenty six", "one and a half", "ninety nine percent", "a hundred and one"];
    for (const p of phrases) expect(numberWordsToDigits(p.split(" "))).toEqual(ref.numberWordsToDigits(p.split(" ")));
  });

  it("collects desktop and Android results the same way", () => {
    const results = [
      { transcript: "good morning", isFinal: true },
      { transcript: "good morning every class", isFinal: true },
      { transcript: "the teacher shows", isFinal: true },
      { transcript: "the teachers shows a QR code", isFinal: false },
    ];
    expect(collectHeard(results)).toBe(ref.collectHeard(results));
    expect(collectHeard(results, { cumulative: true })).toBe(ref.collectHeard(results, { cumulative: true }));
  });
});
