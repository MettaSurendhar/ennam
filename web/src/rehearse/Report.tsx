import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Flow } from "../api/types";
import { BrandMark } from "../components/BrandMark";
import { fmt } from "../talk/model";
import { Icon } from "../ui/Icon";
import { toast } from "../ui/toasts";
import { fullRuns, restoreReports, useRuns, type FinishedRun } from "./runs";
import { paceWord } from "./pace";
import { MONOTONE_ST, usualRange } from "./prosody";
import { ScoringNote, TalkReview } from "./TalkReview";
import type { ScoreParts } from "./types";

const ROWS: [keyof ScoreParts, string][] = [["accuracy", "Accuracy"], ["key_terms", "Key terms"], ["pace", "Pace"], ["fluency", "Fluency"], ["timing", "Timing"]];
const one = (v: number): string => (Number.isInteger(v) ? String(v) : v.toFixed(1));

// How it was said, at a glance (REHEARSAL.md §8): one tile each for pace, pauses, slow phrases,
// stress and your voice's range. The lines behind each are in the part rows below. "What's this?"
// says, in one line each, what every tile checks.
function DeliveryStrip({ run }: { run: FinishedRun }): React.ReactElement {
  const [explain, setExplain] = useState(false);
  const { pauses, slows } = run.delivery;
  const stress = run.review?.stress ?? null;
  const words = run.script.words;
  const raw = (a: number, b: number): string => words.slice(Math.max(0, a), b + 1).map((w) => w.raw).join(" ");
  const tally = <T extends { status: string }>(xs: T[]): { tag: string; bad: boolean } => {
    const judged = xs.filter((x) => x.status !== "open");
    const held = judged.filter((x) => x.status === "held").length;
    if (judged.length === 0) return { tag: "Not judged", bad: false };
    return { tag: `${held} of ${judged.length} held${judged.length < xs.length ? ` · ${xs.length - judged.length} not judged` : ""}`, bad: held < judged.length };
  };
  const usual = usualRange(run.review?.lines ?? []);
  const wpm = run.report.wpm;
  const tiles: { label: string; tag: string; bad: boolean; note: string }[] = [];
  if (wpm !== null) tiles.push({ label: "Pace", tag: paceWord(wpm), bad: paceWord(wpm) !== "Good pace", note: `You took ${fmt(run.secs)} for the talk.` });
  if (pauses.length) {
    const rushed = pauses.filter((p) => p.status === "rushed").slice(0, 2);
    tiles.push({ label: "Pauses at the dot", ...tally(pauses), note: rushed.length ? `Rushed after ${rushed.map((p) => `“${raw(p.mark.after - 2, p.mark.after)}”`).join(" and ")}.` : "Every full pause held." });
  }
  if (slows.length) tiles.push({ label: "Slow phrases", ...tally(slows), note: "Wider letters mean slow down." });
  tiles.push(stress && stress.length
    ? { label: "Stress", ...tally(stress), note: "Bold words should stand out from their line." }
    : { label: "Stress", tag: "Not judged", bad: false, note: "Judged from the recording, with Deepgram." });
  if (usual !== null) {
    const narrow = usual < MONOTONE_ST;
    tiles.push({ label: "Voice range", tag: narrow ? "Narrow" : "Lively", bad: narrow, note: narrow ? `Your pitch moved about ${usual} semitones a line. Let it rise and fall more.` : `Your pitch moved about ${usual} semitones a line.` });
  }
  return (
    <section className="card" style={{ marginTop: 20 }} aria-labelledby="how-h">
      <div className="card-h">
        <h3 id="how-h">How you said it</h3>
        <button type="button" className="btn sm ghost" aria-expanded={explain} aria-controls="how-strip" onClick={() => setExplain(!explain)}>
          <Icon name="info" size="sm" /> {explain ? "Hide the explanations" : "What's this?"}
        </button>
      </div>
      {explain && <p className="muted" style={{ fontSize: 14, margin: "0 0 12px" }}>Not how many words you said, but how you said them: the marks in your talk, checked against your recording. Each line that needs work is marked in your talk below.</p>}
      <div className="dl-strip" id="how-strip">
        {tiles.map((t) => (
          <div className="dl-tile" key={t.label}>
            <strong>{t.label}</strong>
            <span className={`tag ${t.bad ? "bad" : "ok"}`}>{t.tag}</span>
            <p>{t.note}</p>
            {explain && <p className="dl-what">{WHAT[t.label]}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

/** What each tile checks, in plain words. */
const WHAT: Record<string, string> = {
  "Pace": "How fast you spoke, from your first word to your last. Good is a calm, steady speed, a little over 2 words a second.",
  "Pauses at the dot": "At each • in your talk, did you stop for at least half a second? That pause lets a point land and gives you a breath.",
  "Slow phrases": "The phrases in wider letters. Did you say them clearly slower than the rest, so they stand out?",
  "Stress": "The bold words. Did you say each a little louder or higher than the words around it?",
  "Voice range": "How much your voice rises and falls across a line. A lively voice keeps people listening; one note sounds flat.",
};

/** ?debug=1: how far the stage trailed your voice in this run. */
function StageDelay({ run }: { run: FinishedRun }): React.ReactElement {
  const ms = run.review?.stageLagMs ?? null;
  return <p className="debug-note">Stage delay: {ms === null ? "not measured (needs a hybrid run with a careful pass)" : `${(ms / 1000).toFixed(2)} s behind your voice (median over words)`}</p>;
}

/** The reports you can open: the full talk, and each part practised since. */
function RunSwitch({ talkId, run, flow }: { talkId: string; run: FinishedRun; flow: Flow }): React.ReactElement | null {
  const lastFull = useRuns((s) => s.lastFull[talkId]);
  const practice = useRuns((s) => s.practice[talkId]) ?? {};
  const showFull = useRuns((s) => s.showFull);
  const showPractice = useRuns((s) => s.showPractice);
  const parts = flow.segments.flatMap((g, k) => (practice[g.id] ? [{ id: g.id, n: k + 1, run: practice[g.id]! }] : []));
  if (parts.length === 0) return null;
  return (
    <nav className="rp-runs" aria-label="Reports from this session">
      {lastFull && (
        <button type="button" className="chip" aria-current={run === lastFull ? "page" : undefined} onClick={() => showFull(talkId)}>
          Full talk{lastFull.n !== null ? ` · Run ${lastFull.n}` : ""}
        </button>
      )}
      {parts.map((p) => (
        <button type="button" className="chip" key={p.id} aria-current={run === p.run ? "page" : undefined} onClick={() => showPractice(talkId, p.id)}>
          Part {p.n} practice{p.run.report.slips.length === 0 ? " ✓" : ""}
        </button>
      ))}
    </nav>
  );
}

export function Report({ talkId, title, flow }: { talkId: string; title: string; flow: Flow }): React.ReactElement {
  const navigate = useNavigate();
  const run = useRuns((s) => s.last[talkId]);
  const lastFull = useRuns((s) => s.lastFull[talkId]);
  const showFull = useRuns((s) => s.showFull);
  // No run in memory (another device, or a reload): open the talk's saved report.
  const [opening, setOpening] = useState(!run);
  useEffect(() => {
    if (run) return;
    let live = true;
    void restoreReports(talkId).finally(() => { if (live) setOpening(false); });
    return () => { live = false; };
  }, [talkId, run]);
  if (!run && opening) {
    return <div style={{ display: "grid", gap: 12 }} aria-label="Opening your last report"><div className="skel" style={{ height: 140 }} /><div className="skel" style={{ width: "70%" }} /></div>;
  }
  if (!run) {
    return (
      <section className="card">
        <div className="empty"><p>No run yet. Rehearse once, and your score and what to practise will show here.</p>
          <div className="row"><button type="button" className="btn voice" onClick={() => navigate(`/talk/${talkId}/rehearse`)}><Icon name="mic" size="sm" /> Start rehearsal</button></div></div>
      </section>
    );
  }
  const r = run.report;
  const isFocus = run.focusSegmentId !== null;
  const partNumber = (segmentId: string): number => flow.segments.findIndex((s) => s.id === segmentId) + 1;
  const practise = (segmentId: string) => navigate(`/talk/${talkId}/rehearse?part=${segmentId}`);
  const trend = isFocus ? [] : fullRuns(talkId).slice(-5);
  const firstSlip = r.slips[0];
  const firstNumber = r.remarks[0]?.good ? 0 : 1;
  const rows = ROWS.filter(([k]) => r.max[k] > 0);
  const copySummary = () => {
    const prev = trend.length > 1 ? trend[trend.length - 2]!.score : null;
    const missed = r.keyTerms.filter((t) => !t.said).map((t) => t.term).join(", ") || "nothing";
    const text = `Ennam · ${title} · Run ${run.n}: ${r.score}/100${prev !== null ? ` (${prev} → ${r.score})` : ""}. Pace: ${r.wpm === null ? "–" : paceWord(r.wpm).toLowerCase()}, ${r.fillers.total} fillers. Missed: ${missed}.`;
    void navigator.clipboard?.writeText(text).then(() => toast("Summary copied."), () => toast(text, undefined, 8000));
  };

  return (
    <>
      <RunSwitch talkId={talkId} run={run} flow={flow} />
      {isFocus && (
        <div className="banner"><Icon name="target" size="sm" /><span>Result for <strong>{run.focusLabel}</strong>.</span>
          {lastFull && <button type="button" className="btn sm" onClick={() => showFull(talkId)}>Back to the full-talk report</button>}</div>
      )}
      <section className="card rp-hero">
        <div className="ring" style={{ "--v": r.score } as React.CSSProperties} role="img" aria-label={`Score ${r.score} out of 100`}><b>{r.score}</b><small>out of 100</small></div>
        <div>
          <p className="eyebrow">{isFocus ? "Practice run" : `Run ${run.n}`} · Listen · {fmt(run.secs)}{r.wpm !== null ? ` · ${paceWord(r.wpm)}` : ""}</p>
          <h2 className="verdict">{r.verdict}</h2>
          <div className="row">
            {isFocus
              ? <button type="button" className="btn" onClick={() => navigate(`/talk/${talkId}/rehearse`)}><Icon name="rotate" size="sm" /> Rehearse the whole talk</button>
              : firstSlip
                ? <button type="button" className="btn voice" onClick={() => practise(firstSlip.segmentId)}><Icon name="mic" size="sm" /> Practise part {partNumber(firstSlip.segmentId)}</button>
                : <button type="button" className="btn" onClick={() => navigate(`/talk/${talkId}/draft`)}>Back to Draft</button>}
          </div>
        </div>
        {trend.length > 0 && (
          <div className="trend-box">
            <div className="spread" style={{ marginBottom: 10 }}><p className="eyebrow">Your runs</p><button type="button" className="btn sm ghost" onClick={copySummary}><Icon name="share" size="sm" /> Copy summary</button></div>
            <div className="trend">
              {trend.map((x, i) => (
                <div className={`tb${i === trend.length - 1 ? " now" : ""}`} key={i}><b>{x.score}</b><i style={{ height: Math.max(8, Math.round(x.score * 0.78)) }} /><span>{x.sample ? "Sample" : `Run ${fullRuns(talkId).length - trend.length + i + 1}`}</span></div>
              ))}
            </div>
          </div>
        )}
      </section>
      <div className="rp-grid">
        <section className="card">
          <div className="card-h"><h3>Breakdown</h3><span className="faint" style={{ fontSize: 13 }}>Calculated from what you said</span></div>
          <div className="bars2">
            {rows.map(([k, label]) => (
              <div className="brow" key={k}>
                <strong>{label}</strong>
                <div className="bar"><i style={{ width: `${Math.round((r.parts[k] / r.max[k]) * 100)}%` }} /></div>
                <span className="num">{one(r.parts[k])}/{r.max[k]}</span>
                <span className="why">{r.why[k]}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-h"><h3>Work on these</h3></div>
          <ol className="remarks">
            {r.remarks.map((x, i) => <li key={i}><span className={`rn${x.good ? " good" : ""}`}>{x.good ? <Icon name="check" size="sm" /> : i + firstNumber}</span><span>{x.text}</span></li>)}
          </ol>
          <div className="says"><BrandMark size={30} /><div><span className="lbl">Ennam says</span><p>{r.motivation}</p></div></div>
        </section>
      </div>
      {new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("debug") === "1" && <StageDelay run={run} />}
      <DeliveryStrip run={run} />
      <TalkReview run={run} onPractise={practise} />
      <ScoringNote stressJudged={Boolean(run.review?.stress)} />
      <div className="sticky-foot">
        <button type="button" className="btn lg" onClick={() => navigate(`/talk/${talkId}/draft`)}>Back to Draft</button>
        <button type="button" className="btn voice lg" onClick={() => (isFocus ? practise(run.focusSegmentId!) : navigate(`/talk/${talkId}/rehearse`))}><Icon name="mic" /> {isFocus ? "Practise again" : "Rehearse again"}</button>
      </div>
    </>
  );
}
