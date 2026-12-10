// One line of the talk that wasn't said as marked (REHEARSAL.md §8.2): what was wrong, with its
// numbers; your pitch line; and two voices to compare, yours and a model's.
import { useEffect, useState } from "react";
import { Icon } from "../ui/Icon";
import { PAUSE_MIN_MS, SLOW_RATIO } from "./delivery";
import { MONOTONE_ST, STRESS_ST, TRAIL_DB, type LineProsody } from "./prosody";
import { STRESS_DB } from "./review";
import type { FinishedRun } from "./runs";
import { modelLine, playModel, playYours, stopVoices } from "./voices";

const secs1 = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

/** What went wrong on one line, in words, with the number each was judged on. */
export function lineIssues(run: FinishedRun, words: number[], prosody: LineProsody | undefined): string[] {
  const script = run.script;
  const inLine = (i: number): boolean => words.includes(i);
  const text = (a: number, b: number): string => script.words.slice(a, b + 1).map((w) => w.raw).join(" ").replace(/[.,;:!?]+$/, "");
  const out: string[] = [];
  if (prosody?.monotone) out.push(`Flat: your pitch moved only ${prosody.rangeSt} semitones across this line. Let it rise and fall at least ${MONOTONE_ST}.`);
  for (const s of run.review?.stress ?? []) {
    if (s.status !== "rushed" || s.db === null || !inLine(s.mark.start)) continue;
    const pitch = s.st === null ? "" : ` and ${s.st >= 0 ? `${s.st} semitones higher` : `${-s.st} semitones lower`}`;
    out.push(`“${text(s.mark.start, s.mark.end)}” didn't stand out: ${s.db >= 0 ? `${s.db} dB louder` : `${-s.db} dB quieter`}${pitch} than the rest of the line. It needs ${STRESS_DB} dB louder or ${STRESS_ST} semitones higher.`);
  }
  for (const s of run.delivery.slows) {
    if (s.status !== "rushed" || s.ratio === null || !inLine(s.mark.start)) continue;
    const pct = Math.round((s.ratio - 1) * 100);
    out.push(`“${text(s.mark.start, s.mark.end)}” was ${pct >= 0 ? `only ${pct}% slower` : `${-pct}% faster`} than your usual pace. Slow it down by ${Math.round((SLOW_RATIO - 1) * 100)}% or more.`);
  }
  if (prosody?.trailDb !== null && prosody?.trailDb !== undefined) out.push(`Trailed off: the last word was ${prosody.trailDb} dB quieter than the rest of the line (${TRAIL_DB} dB or more is trailing off). Keep your voice up to the full stop.`);
  const last = words[words.length - 1];
  for (const p of run.delivery.pauses) {
    if (p.status !== "rushed" || p.mark.after !== last) continue;
    out.push(`No full pause at the dot: ${p.gapMs === null ? "none" : secs1(Math.max(0, p.gapMs))}. Hold it for ${secs1(PAUSE_MIN_MS)} or more.`);
  }
  return out;
}

/** Your pitch across the line, with the bold words shaded. Flat lines look flat: the scale is at least 8 semitones. */
function PitchLine({ run, prosody }: { run: FinishedRun; prosody: LineProsody }): React.ReactElement {
  const W = 600;
  const H = 90;
  const values = prosody.contour.flatMap((p) => (p.st === null ? [] : [p.st]));
  const mid = (Math.min(...values) + Math.max(...values)) / 2;
  const half = Math.max(4, (Math.max(...values) - Math.min(...values)) / 2 + 1);
  const y = (st: number): number => H - 14 - ((st - (mid - half)) / (2 * half)) * (H - 24);
  const paths: string[] = [];
  let d = "";
  for (const p of prosody.contour) {
    if (p.st === null) { if (d) paths.push(d); d = ""; continue; }
    d += `${d ? "L" : "M"}${(p.x * W).toFixed(1)},${y(p.st).toFixed(1)}`;
  }
  if (d) paths.push(d);
  const stressed = prosody.spans.filter((s) => run.script.words[s.i]!.stress);
  return (
    <svg className="pitch" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img"
      aria-label={`Your pitch on this line moved ${prosody.rangeSt} semitones${prosody.monotone ? ", which is flat" : ""}.`}>
      {stressed.map((s) => <rect key={s.i} x={s.from * W} y={0} width={Math.max(2, (s.to - s.from) * W)} height={H - 12} className="pitch-st" />)}
      {paths.map((p, k) => <path key={k} d={p} className="pitch-line" />)}
      {stressed.map((s) => <text key={`t${s.i}`} x={((s.from + s.to) / 2) * W} y={H - 1} textAnchor="middle" className="pitch-w">{run.script.words[s.i]!.raw.replace(/[.,;:!?]+$/, "")}</text>)}
    </svg>
  );
}

export function LineCoach({ run, words, issues, prosody }: { run: FinishedRun; words: number[]; issues: string[]; prosody: LineProsody | undefined }): React.ReactElement {
  const [playing, setPlaying] = useState<"yours" | "model" | null>(null);
  const [usedBrowser, setUsedBrowser] = useState(false);
  useEffect(() => () => stopVoices(), []);
  const audio = run.audio ?? null;
  const done = (): void => setPlaying(null);
  const toggle = (which: "yours" | "model"): void => {
    if (playing) { stopVoices(); if (playing === which) return; }
    setPlaying(which);
    if (which === "yours" && audio && prosody) playYours(audio, prosody.startMs, prosody.endMs, done);
    if (which === "model") void playModel(modelLine(run.script, words), done).then((v) => setUsedBrowser(v === "browser"));
  };
  return (
    <div className="coach">
      <p className="coach-line">{words.map((i) => run.script.words[i]!.raw).join(" ")}</p>
      <ul className="rv-notes">{issues.map((n, k) => <li key={k}>{n}</li>)}</ul>
      {prosody && <PitchLine run={run} prosody={prosody} />}
      <div className="row">
        {audio && prosody && (
          <button type="button" className="btn sm" aria-pressed={playing === "yours"} onClick={() => toggle("yours")}>
            <Icon name={playing === "yours" ? "pause" : "play"} size="sm" /> {playing === "yours" ? "Stop" : "Play yours"}
          </button>
        )}
        <button type="button" className="btn sm voice" aria-pressed={playing === "model"} onClick={() => toggle("model")}>
          <Icon name={playing === "model" ? "pause" : "volume"} size="sm" /> {playing === "model" ? "Stop" : "Play a model"}
        </button>
      </div>
      {usedBrowser && <p className="faint" style={{ fontSize: 13, margin: 0 }}>Read by your browser's voice: no Gemini key is set, so it is rougher than a real model.</p>}
    </div>
  );
}
