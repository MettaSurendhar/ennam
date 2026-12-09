// Shared by the engine's tests: the same talk and helpers as the self-tests in
// docs/reference/listen-engine.js.
import { heardTokens } from "./normalize";
import { buildScript, parseMarks } from "./script";
import type { MatchResult, ScriptWord, SegmentInput, WordState } from "./types";

export const SEGMENTS: SegmentInput[] = [
  { id: "s1", title: "Opening", role: "hook", text: "Good morning. // Every class in our college starts with *five minutes* of roll call, / and some students answer for friends who are *not even there*." },
  { id: "s2", title: "Proxy attendance", role: "problem", text: "That is *proxy attendance*. / Roll call wastes time in every single class, // and at the end, ~the register is still wrong~." },
  { id: "s3", title: "How it works", role: "how", text: "So we built a *QR code* attendance app. / The app checks each student's *college ID* before it marks them present. / It runs on Node.js, / and every scan is stored in MongoDB." },
  { id: "s4", title: "Test result", role: "proof", text: "We tested it with *60 students* in one real class. // Every student was marked in ~under one minute~, / with *zero* proxy entries." },
];
export const TERMS = ["QR code", "college ID", "Node.js", "MongoDB", "60 students", "under one minute"];

export const script = buildScript(SEGMENTS, TERMS);
export const W = script.words;

export const plain = (si: number): string =>
  parseMarks(SEGMENTS[si]!.text).flatMap((t) => ("word" in t ? [t.word] : [])).join(" ");
export const said = (text: string): string[] => heardTokens(text);
export const idxIn = (words: ScriptWord[], raw: string, from = 0): number =>
  words.findIndex((w, i) => i >= from && w.raw.replace(/[.,]$/, "") === raw);
export const idx = (raw: string, from = 0): number => idxIn(W, raw, from);
export const stateOf = (r: MatchResult, raw: string, from = 0): WordState | undefined => r.states[idx(raw, from)];
export const segStart = (segmentId: string): number => W.findIndex((w) => w.segmentId === segmentId);
export const allPlain = (): string => SEGMENTS.map((_, i) => plain(i)).join(" ");
