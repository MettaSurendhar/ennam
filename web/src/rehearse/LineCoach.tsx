// One line of the talk that wasn't said as marked (REHEARSAL.md §8.2): at most two things to fix,
// each in plain words with the number it was judged on; then your line and the model's, each as a
// string with its play button: red boxes where yours went wrong, green where the model shows how.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon } from "../ui/Icon";
import { PAUSE_MIN_MS, SLOW_RATIO } from "./delivery";
import { flatForYou, MONOTONE_ST, STRESS_ST, TRAIL_DB, type LineProsody } from "./prosody";
import { STRESS_DB } from "./review";
import type { FinishedRun } from "./runs";
import { modelLine, modelWave, playModel, playYours, progress, stopVoices, type ModelVoice } from "./voices";
import { StringRow, type Box, type Label } from "./Wave";
import { BARS, envelope, heights, loudLevel, pcmSample, spreadWords, voicedSpan } from "./waveform";

export const MAX_ISSUES = 2;
const EDGE_MS = 150; // a little room either side of the line
const AFTER_PAUSE_MS = 250; // after a dot, your string runs on into the next word, to show the gap
const MODEL_PAUSE_SECS = 0.8; // the model's clip is one line: a dot's pause is drawn after it
const RATE = 16_000;

const secs1 = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

/** One thing to fix: what to do, in plain words, and the numbers behind it. */
export type Issue = { text: string; numbers: string };

/**
 * What went wrong on one line, most important first, at most MAX_ISSUES: a rushed pause, an
 * unstressed bold word, a rushed slow phrase, trailing off, a flat line (against your usual line).
 */
export function lineIssues(run: FinishedRun, words: number[], prosody: LineProsody | undefined, usual: number | null): Issue[] {
  const script = run.script;
  const inLine = (i: number): boolean => words.includes(i);
  const text = (a: number, b: number): string => script.words.slice(a, b + 1).map((w) => w.raw).join(" ").replace(/[.,;:!?]+$/, "");
  const out: Issue[] = [];
  const last = words[words.length - 1];
  for (const p of run.delivery.pauses) {
    if (p.status !== "rushed" || p.mark.after !== last) continue;
    out.push({ text: "No full pause at the dot. Stop, breathe, and look up before the next line.", numbers: `Your pause: ${p.gapMs === null ? "none" : secs1(Math.max(0, p.gapMs))}. Hold it for ${secs1(PAUSE_MIN_MS)} or more.` });
  }
  for (const s of run.review?.stress ?? []) {
    if (s.status !== "rushed" || s.db === null || !inLine(s.mark.start)) continue;
    const pitch = s.st === null ? "" : `, ${s.st >= 0 ? `${s.st} semitones higher` : `${-s.st} semitones lower`}`;
    out.push({
      text: `“${text(s.mark.start, s.mark.end)}” didn't stand out. Say it a little louder or higher than the words around it.`,
      numbers: `${s.db >= 0 ? `${s.db} dB louder` : `${-s.db} dB quieter`}${pitch} than the rest of the line. Stressed is ${STRESS_DB} dB louder or ${STRESS_ST} semitones higher.`,
    });
  }
  for (const s of run.delivery.slows) {
    if (s.status !== "rushed" || s.ratio === null || !inLine(s.mark.start)) continue;
    const pct = Math.round((s.ratio - 1) * 100);
    out.push({
      text: `“${text(s.mark.start, s.mark.end)}” needed to be slower. Give each word its own beat.`,
      numbers: `${pct >= 0 ? `Only ${pct}% slower` : `${-pct}% faster`} than your usual pace. Slow is ${Math.round((SLOW_RATIO - 1) * 100)}% slower or more.`,
    });
  }
  if (prosody?.trailDb != null) {
    out.push({ text: "Your voice trailed off at the end. Keep it up to the full stop.", numbers: `The last word was ${prosody.trailDb} dB quieter than the rest of the line. ${TRAIL_DB} dB or more is trailing off.` });
  }
  if (prosody && flatForYou(prosody, usual)) {
    out.push({
      text: "This line stayed on one note. Let your voice rise on the important words.",
      numbers: `Your pitch moved ${prosody.rangeSt} semitones across it${usual !== null ? `, against ${usual} on your usual line` : ""}. Under ${MONOTONE_ST} is flat.`,
    });
  }
  return out.slice(0, MAX_ISSUES);
}

// One loud level per recording, so every line's string is on the same scale.
const levels = new WeakMap<Int16Array, number>();
const loudOf = (pcm: Int16Array): number => {
  let v = levels.get(pcm);
  if (v === undefined) { v = loudLevel(pcmSample(pcm), pcm.length); levels.set(pcm, v); }
  return v;
};

const bare = (raw: string): string => raw.replace(/[.,;:!?]+$/, "");

type Yours = { startMs: number; endMs: number; bars: number[]; boxes: Box[]; labels: Label[] };

/** Your string for a line: its timed words, red boxes on bold words that didn't stand out and a rushed pause. */
function yoursOf(run: FinishedRun, words: number[], audio: Int16Array, flagged: Set<number>): Yours | null {
  const times = run.review?.times;
  if (!times) return null;
  const timed = words.filter((i) => times.saidAt[i] !== undefined && times.endAt[i] !== undefined);
  if (timed.length === 0) return null;
  const last = words[words.length - 1]!;
  const dot = run.delivery.pauses.find((p) => p.mark.after === last && p.status !== "open");
  const next = dot ? times.saidAt[dot.mark.before] : undefined;
  const startMs = Math.max(0, times.saidAt[timed[0]!]! - EDGE_MS);
  const endMs = next !== undefined ? next + AFTER_PAUSE_MS : times.endAt[timed[timed.length - 1]!]! + EDGE_MS;
  if (endMs <= startMs) return null;
  const x = (ms: number): number => Math.min(1, Math.max(0, (ms - startMs) / (endMs - startMs)));
  const bars = heights(envelope(pcmSample(audio), (startMs * RATE) / 1000, (endMs * RATE) / 1000, BARS), loudOf(audio));
  const labels: Label[] = timed.map((i) => ({ from: x(times.saidAt[i]!), to: x(times.endAt[i]!), text: bare(run.script.words[i]!.raw), strong: run.script.words[i]!.stress }));
  const boxes: Box[] = [];
  for (const s of run.review?.stress ?? []) {
    if (!flagged.has(s.mark.start) || !words.includes(s.mark.start)) continue;
    const a = times.saidAt[s.mark.start];
    const b = times.endAt[s.mark.end];
    if (a !== undefined && b !== undefined) boxes.push({ from: x(a), to: x(b), label: "not stressed" });
  }
  if (dot?.status === "rushed" && dot.gapMs !== null && next !== undefined) {
    boxes.push({ from: x(next - Math.max(0, dot.gapMs)), to: x(next), label: dot.gapMs < 50 ? "no pause" : `pause ${secs1(Math.max(0, dot.gapMs))}` });
  }
  return { startMs, endMs, bars, boxes, labels };
}

type Model = { bars: number[]; boxes: Box[]; labels: Label[]; share: number };

/** The model's string: green boxes on its bold words (placed by syllables: it has no word times) and the pause after a dot. */
function modelOf(run: FinishedRun, words: number[], clip: { bars: number[]; secs: number }, flagged: Set<number>): Model {
  const pause = run.delivery.pauses.find((p) => p.mark.after === words[words.length - 1] && p.status !== "open");
  const dot = pause !== undefined;
  const share = dot ? clip.secs / (clip.secs + MODEL_PAUSE_SECS) : 1;
  const tail = dot ? Math.round((BARS * (1 - share)) / share) : 0;
  const bars = [...clip.bars, ...new Array<number>(tail).fill(0)];
  const voiced = voicedSpan(clip.bars);
  const spans = spreadWords(words.map((i) => run.script.words[i]!.raw), voiced.from * share, voiced.to * share);
  const labels: Label[] = [];
  const boxes: Box[] = [];
  words.forEach((i, k) => {
    const w = run.script.words[i]!;
    if (!w.stress) return;
    labels.push({ ...spans[k]!, text: bare(w.raw), strong: true });
    // A box only where yours went wrong: the model shows how. One box for a run of bold words.
    if (flagged.has(i) && !flagged.has(words[k - 1] ?? -1)) {
      let end = k;
      while (words[end + 1] !== undefined && flagged.has(words[end + 1]!)) end++;
      boxes.push({ from: spans[k]!.from, to: spans[end]!.to, label: "stressed" });
    }
  });
  if (pause?.status === "rushed") boxes.push({ from: share, to: 1, label: "full pause" });
  return { bars, boxes, labels, share };
}

export function LineCoach({ run, words, issues, flagged }: { run: FinishedRun; words: number[]; issues: Issue[]; flagged: Set<number> }): React.ReactElement {
  const [playing, setPlaying] = useState<"yours" | "model" | null>(null);
  const [voice, setVoice] = useState<ModelVoice | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [clip, setClip] = useState<{ bars: number[]; secs: number } | null>(null);
  const plays = useRef(0);
  const audio = run.audio ?? null;
  const line = useMemo(() => modelLine(run.script, words), [run, words]);
  const yours = useMemo(() => (audio ? yoursOf(run, words, audio, flagged) : null), [run, words, audio, flagged]);
  const model = useMemo(() => (clip ? modelOf(run, words, clip, flagged) : null), [run, words, clip, flagged]);
  useEffect(() => () => stopVoices(), []);
  // The model's string, once its clip is here (fetched ahead, or on its first play).
  useEffect(() => {
    let live = true;
    void modelWave(line).then((c) => { if (live && c) setClip(c); });
    return () => { live = false; };
  }, [line, voice]); // again after a play, in case fetching ahead failed
  // The playhead, while a clip plays.
  useEffect(() => {
    if (!playing) { setAt(null); return; }
    let frame = requestAnimationFrame(function tick() { setAt(progress()); frame = requestAnimationFrame(tick); });
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const toggle = (which: "yours" | "model"): void => {
    if (playing) { stopVoices(); if (playing === which) { setPlaying(null); return; } }
    // Only this play's end resets the card: an earlier clip being stopped mustn't.
    const id = ++plays.current;
    const done = (): void => { if (plays.current === id) setPlaying(null); };
    setPlaying(which);
    if (which === "yours" && audio && yours) playYours(audio, yours.startMs, yours.endMs, done);
    if (which === "model") void playModel(line, done).then(setVoice);
  };
  const modelAt = playing === "model" && at !== null && model ? at * model.share : null;
  return (
    <div className="coach">
      <p className="coach-line">{words.map((i) => run.script.words[i]!.raw).join(" ")}</p>
      <ul className="coach-issues">
        {issues.map((n, k) => <IssueLine key={k} issue={n} />)}
      </ul>
      <div className="strings">
        {yours && (
          <StringRow who="Yours" tone="you" playing={playing === "yours"} onPlay={() => toggle("yours")}
            bars={yours.bars} boxes={yours.boxes} labels={yours.labels} progress={playing === "yours" ? at : null} empty="" />
        )}
        <StringRow who="Model" tone="model" playing={playing === "model"} onPlay={() => toggle("model")}
          bars={yours ? model?.bars ?? null : null} boxes={model?.boxes ?? []} labels={model?.labels ?? []} progress={modelAt}
          empty={!yours ? "" : voice && !voice.gemini ? "No model line: Gemini didn't read this one (see the warning)." : "The model's line shows here once Gemini has read it."} />
      </div>
      <div className="coach-notes">
        {yours && <Note kind="info" label="How to read the lines">The line swings wider where the voice is louder and lies flat in silence. Red boxes: what to fix in yours. Indigo boxes: the same place in the model, done right.</Note>}
        {voice && !voice.gemini && <Note kind="warn" label="Browser voice">{voice.why}</Note>}
        {voice?.gemini && debugOn() && <p className="debug-note">Model voice: Gemini key {voice.keyName ?? "unknown"}</p>}
      </div>
    </div>
  );
}

/** What to fix, always shown; the numbers behind it on request. */
function IssueLine({ issue }: { issue: Issue }): React.ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <span>{issue.text}</span>{" "}
      <button type="button" className="why" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide" : "Why?"}</button>
      {open && <small>{issue.numbers}</small>}
    </li>
  );
}

/** A small note under the lines: an info (indigo) or warning (marigold) icon. Its text shows on
 *  hover or keyboard focus, and a tap keeps it open (touch screens). */
function Note({ kind, label, children }: { kind: "info" | "warn"; label: string; children: React.ReactNode }): React.ReactElement {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`note ${kind}${open ? " open" : ""}`}>
      <button type="button" aria-label={label} aria-describedby={id} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name={kind === "info" ? "info" : "warn"} size="sm" />
      </button>
      <p id={id} role="tooltip" className="tip">{children}</p>
    </div>
  );
}

const debugOn = (): boolean => new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("debug") === "1";
