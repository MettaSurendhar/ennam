// One line of the talk that wasn't said as marked (REHEARSAL.md §8.2): at most two things to fix,
// each in plain words with the number it was judged on; the line as you said it, each word raised or
// lowered by your pitch; and two voices to compare, yours and a model's.
import { useEffect, useState } from "react";
import { Icon } from "../ui/Icon";
import { PAUSE_MIN_MS, SLOW_RATIO } from "./delivery";
import { flatForYou, MONOTONE_ST, STRESS_ST, TRAIL_DB, type LineProsody } from "./prosody";
import { STRESS_DB } from "./review";
import type { FinishedRun } from "./runs";
import { modelLine, playModel, playYours, stopVoices } from "./voices";

export const MAX_ISSUES = 2;
const PX_PER_ST = 2.5;
const MAX_LIFT_PX = 14;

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

/** The line as you said it: each word lifted or lowered by its pitch against the line. */
function SaidLine({ run, words, prosody, flagged }: { run: FinishedRun; words: number[]; prosody: LineProsody; flagged: Set<number> }): React.ReactElement {
  const st = new Map(prosody.wordSt.map((w) => [w.i, w.st]));
  return (
    <p className="said" aria-label={`How you said it: higher words were said at a higher pitch. Your pitch moved ${prosody.rangeSt} semitones across the line.`}>
      {words.map((i) => {
        const w = run.script.words[i]!;
        const v = st.get(i);
        const lift = v == null ? 0 : Math.max(-MAX_LIFT_PX, Math.min(MAX_LIFT_PX, v * PX_PER_ST));
        const cls = ["sw", w.stress ? "st" : "", v == null ? "quiet" : "", flagged.has(i) ? "rv-stress" : ""].filter(Boolean).join(" ");
        return <span key={i} className={cls} style={{ transform: `translateY(${(-lift).toFixed(1)}px)` }}>{w.raw}</span>;
      })}
    </p>
  );
}

export function LineCoach({ run, words, issues, prosody, flagged }: { run: FinishedRun; words: number[]; issues: Issue[]; prosody: LineProsody | undefined; flagged: Set<number> }): React.ReactElement {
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
      {prosody
        ? <SaidLine run={run} words={words} prosody={prosody} flagged={flagged} />
        : <p className="coach-line">{words.map((i) => run.script.words[i]!.raw).join(" ")}</p>}
      <ul className="coach-issues">
        {issues.map((n, k) => <li key={k}><span>{n.text}</span><small>{n.numbers}</small></li>)}
      </ul>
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
