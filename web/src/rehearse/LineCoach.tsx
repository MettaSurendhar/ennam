// One line of the talk that wasn't said as marked (REHEARSAL.md §8.2): at most two things to fix,
// each in plain words with the number it was judged on; your line as a voice-note wave above the
// model's; and the two voices to play.
import { useEffect, useMemo, useState } from "react";
import { Icon } from "../ui/Icon";
import { PAUSE_MIN_MS, SLOW_RATIO } from "./delivery";
import { flatForYou, MONOTONE_ST, STRESS_ST, TRAIL_DB, type LineProsody } from "./prosody";
import { STRESS_DB } from "./review";
import type { FinishedRun } from "./runs";
import { modelLine, modelWave, playModel, playYours, progress, stopVoices } from "./voices";
import { Wave, type WavePause, type WaveWord } from "./Wave";
import { BARS, envelope, heights, loudLevel, pcmSample } from "./waveform";

export const MAX_ISSUES = 2;
const EDGE_MS = 150; // a little room either side of the line
const AFTER_PAUSE_MS = 250; // after a dot, the wave runs on into the next word, to show the gap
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

// One loud level per recording, so every line's wave is on the same scale.
const levels = new WeakMap<Int16Array, number>();
const loudOf = (pcm: Int16Array): number => {
  let v = levels.get(pcm);
  if (v === undefined) { v = loudLevel(pcmSample(pcm), pcm.length); levels.set(pcm, v); }
  return v;
};

type YourWave = { startMs: number; endMs: number; bars: number[]; words: WaveWord[]; pause: WavePause | null };

/** Your wave for a line: its timed words, and the pause after it when it ends at a dot. */
function yourWave(run: FinishedRun, words: number[], audio: Int16Array, flagged: Set<number>): YourWave | null {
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
  const said: WaveWord[] = timed.map((i) => {
    const w = run.script.words[i]!;
    return { from: x(times.saidAt[i]!), to: x(times.endAt[i]!), text: w.raw.replace(/[.,;:!?]+$/, ""), stress: w.stress ? (flagged.has(i) ? "missed" : "held") : null };
  });
  let pause: WavePause | null = null;
  if (dot && dot.gapMs !== null && next !== undefined) {
    const gap = Math.max(0, dot.gapMs) / 1000;
    pause = { from: x(next - Math.max(0, dot.gapMs)), to: x(next), held: dot.status === "held", text: dot.status === "held" ? `pause ${gap.toFixed(1)} s` : gap < 0.05 ? "no pause" : `pause ${gap.toFixed(1)} s, too short` };
  }
  return { startMs, endMs, bars, words: said, pause };
}

export function LineCoach({ run, words, issues, flagged }: { run: FinishedRun; words: number[]; issues: Issue[]; flagged: Set<number> }): React.ReactElement {
  const [playing, setPlaying] = useState<"yours" | "model" | null>(null);
  const [usedBrowser, setUsedBrowser] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const [model, setModel] = useState<number[] | null>(null);
  const audio = run.audio ?? null;
  const line = useMemo(() => modelLine(run.script, words), [run, words]);
  const yours = useMemo(() => (audio ? yourWave(run, words, audio, flagged) : null), [run, words, audio, flagged]);
  useEffect(() => () => stopVoices(), []);
  // The model's wave, once its clip is here (fetched ahead, or after the first play).
  useEffect(() => { if (playing === null && !model) void modelWave(line).then(setModel); }, [playing, line, model]);
  // The playhead, while a clip plays.
  useEffect(() => {
    if (!playing) { setAt(null); return; }
    let frame = requestAnimationFrame(function tick() { setAt(progress()); frame = requestAnimationFrame(tick); });
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const done = (): void => setPlaying(null);
  const toggle = (which: "yours" | "model"): void => {
    if (playing) { stopVoices(); if (playing === which) return; }
    setPlaying(which);
    if (which === "yours" && audio && yours) playYours(audio, yours.startMs, yours.endMs, done);
    if (which === "model") void playModel(line, done).then((v) => setUsedBrowser(v === "browser"));
  };
  return (
    <div className="coach">
      <p className="coach-line">{words.map((i) => run.script.words[i]!.raw).join(" ")}</p>
      <ul className="coach-issues">
        {issues.map((n, k) => <li key={k}><span>{n.text}</span><small>{n.numbers}</small></li>)}
      </ul>
      {yours && (
        <div className="waves" role="img" aria-label="Your line as a sound wave: taller bars are louder, gaps are silence. Bold words are shaded, red where they didn't stand out.">
          <Wave who="You" bars={yours.bars} words={yours.words} pause={yours.pause} progress={playing === "yours" ? at : null} />
          {model && <Wave who="Model" bars={model} words={[]} pause={null} progress={playing === "model" ? at : null} />}
        </div>
      )}
      <div className="row">
        {audio && yours && (
          <button type="button" className="btn sm" aria-pressed={playing === "yours"} onClick={() => toggle("yours")}>
            <Icon name={playing === "yours" ? "pause" : "play"} size="sm" /> {playing === "yours" ? "Stop" : "Play yours"}
          </button>
        )}
        <button type="button" className="btn sm voice" aria-pressed={playing === "model"} onClick={() => toggle("model")}>
          <Icon name={playing === "model" ? "pause" : "volume"} size="sm" /> {playing === "model" ? "Stop" : "Play a model"}
        </button>
      </div>
      {yours && <p className="wave-key">Taller bars are louder; gaps are silence. A bold word should stand taller than the words around it, and a dot needs a clear gap.</p>}
      {usedBrowser && <p className="faint" style={{ fontSize: 13, margin: 0 }}>Read by your browser's voice: no Gemini key is set, so it is rougher than a real model.</p>}
    </div>
  );
}
