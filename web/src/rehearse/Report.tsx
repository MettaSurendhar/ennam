import { useNavigate } from "react-router-dom";
import type { Flow } from "../api/types";
import { BrandMark } from "../components/BrandMark";
import { fmt, plainText } from "../talk/model";
import { Icon } from "../ui/Icon";
import { speak } from "../ui/speak";
import { toast } from "../ui/toasts";
import { fullRuns, useRuns, type FinishedRun } from "./runs";
import { paceWord } from "./pace";
import { ScoringNote, TalkReview } from "./TalkReview";
import type { ScoreParts, Slip } from "./types";

const ROWS: [keyof ScoreParts, string][] = [["accuracy", "Accuracy"], ["key_terms", "Key terms"], ["pace", "Pace"], ["fluency", "Fluency"], ["timing", "Timing"]];
const one = (v: number): string => (Number.isInteger(v) ? String(v) : v.toFixed(1));

// A slip in context: up to 6 words before and 4 after, inside its part (REHEARSAL.md §8).
function SlipContext({ run, slip }: { run: FinishedRun; slip: Slip }): React.ReactElement {
  const words = run.script.words;
  const first = slip.words[0];
  const last = slip.words[slip.words.length - 1];
  if (first === undefined || last === undefined) return <p className="ctx"><span className="gone">{slip.text}</span></p>;
  const seg = words[first]!.seg;
  let s = first;
  while (s > 0 && words[s - 1]!.seg === seg && first - s < 6) s--;
  let e = last;
  while (e < words.length - 1 && words[e + 1]!.seg === seg && e - last < 4) e++;
  const pick = (a: number, b: number): string => words.slice(a, b + 1).map((w) => w.raw).join(" ");
  const more = (k: number): boolean => k >= 0 && k < words.length && words[k]!.seg === seg;
  return (
    <p className="ctx">
      {more(s - 1) ? "… " : ""}{first > s ? `${pick(s, first - 1)} ` : ""}
      <span className="gone">{pick(first, last)}</span>
      {e > last ? ` ${pick(last + 1, e)}` : ""}{more(e + 1) ? " …" : ""}
    </p>
  );
}

// How it was said (REHEARSAL.md §6.2, §8.1): full pauses and slow phrases, judged from timing,
// and stress, judged from the recording when there is one.
function DeliveryCard({ run, onPractise }: { run: FinishedRun; onPractise: (segmentId: string) => void }): React.ReactElement | null {
  const { pauses, slows } = run.delivery;
  const stress = run.review?.stress ?? null;
  if (pauses.length === 0 && slows.length === 0) return null;
  const words = run.script.words;
  const raw = (a: number, b: number): string => words.slice(Math.max(0, a), b + 1).map((w) => w.raw).join(" ");
  const judgedPauses = pauses.filter((p) => p.status !== "open");
  const judgedSlows = slows.filter((x) => x.status !== "open");
  const rushedPauses = pauses.filter((p) => p.status === "rushed");
  const rushedSlows = slows.filter((x) => x.status === "rushed");
  const summary = (held: number, judged: number, total: number): string =>
    judged === 0 ? "Not enough heard to judge" : `${held} of ${judged} held${judged < total ? ` · ${total - judged} not judged` : ""}`;
  return (
    <section className="card" style={{ marginTop: 20 }}>
      <div className="card-h"><h3>How you said it</h3><span className="faint" style={{ fontSize: 13 }}>From the timing of your words</span></div>
      <div>
        {pauses.length > 0 && (
          <div className="dl-row">
            <div className="spread"><strong>Pauses at the dot</strong><span className={`tag ${rushedPauses.length ? "bad" : "ok"}`}>{summary(judgedPauses.length - rushedPauses.length, judgedPauses.length, pauses.length)}</span></div>
            {rushedPauses.slice(0, 3).map((p) => (
              <div className="spread" key={p.mark.after}>
                <p className="ctx">… {raw(p.mark.after - 3, p.mark.after)} <i className="pulli miss-static" /> {raw(p.mark.before, p.mark.before + 3)} …</p>
                <button type="button" className="btn sm voice" onClick={() => onPractise(words[p.mark.before]!.segmentId)}><Icon name="mic" size="sm" /> Practise this part</button>
              </div>
            ))}
            {rushedPauses.length > 0 && <p className="muted" style={{ fontSize: 14 }}>You ran through {rushedPauses.length === 1 ? "this dot" : "these dots"}. Stop, breathe, and look up before the next line.</p>}
          </div>
        )}
        {slows.length > 0 && (
          <div className="dl-row">
            <div className="spread"><strong>Slow phrases</strong><span className={`tag ${rushedSlows.length ? "bad" : "ok"}`}>{summary(judgedSlows.length - rushedSlows.length, judgedSlows.length, slows.length)}</span></div>
            {rushedSlows.slice(0, 3).map((x) => (
              <div className="spread" key={x.mark.start}>
                <p className="ctx"><span className="gone">{raw(x.mark.start, x.mark.end)}</span></p>
                <button type="button" className="btn sm voice" onClick={() => onPractise(words[x.mark.start]!.segmentId)}><Icon name="mic" size="sm" /> Practise this part</button>
              </div>
            ))}
            {rushedSlows.length > 0 && <p className="muted" style={{ fontSize: 14 }}>Wider letters mean slow down: give each of these words its own beat.</p>}
          </div>
        )}
        <div className="dl-row">
          {stress && stress.length > 0
            ? <>
                <div className="spread"><strong>Stress</strong><span className={`tag ${stress.some((x) => x.status === "rushed") ? "bad" : "ok"}`}>{summary(stress.filter((x) => x.status === "held").length, stress.filter((x) => x.status !== "open").length, stress.length)}</span></div>
                <p className="muted" style={{ fontSize: 14 }}>From the loudness of your recording: a bold word should stand out from the rest of its line.</p>
              </>
            : <>
                <div className="spread"><strong>Stress</strong><span className="tag">Not judged</span></div>
                <p className="muted" style={{ fontSize: 14 }}>Stress is judged from the recording when Ennam listens through Deepgram. Read the bold words with weight.</p>
              </>}
        </div>
      </div>
    </section>
  );
}

export function Report({ talkId, title, flow }: { talkId: string; title: string; flow: Flow }): React.ReactElement {
  const navigate = useNavigate();
  const run = useRuns((s) => s.last[talkId]);
  const lastFull = useRuns((s) => s.lastFull[talkId]);
  const showFull = useRuns((s) => s.showFull);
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
  const partText = (segmentId: string): string => plainText(flow.segments.find((s) => s.id === segmentId)?.text ?? "");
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
      <DeliveryCard run={run} onPractise={practise} />
      <TalkReview run={run} />
      {r.slips.length > 0 && (
        <section className="card" style={{ marginTop: 20 }}>
          <div className="card-h"><h3><Icon name="flag" size="sm" /> Where you slipped</h3><span className="faint" style={{ fontSize: 13 }}>Missed words, in context</span></div>
          <div className="mist">
            {r.slips.map((slip, i) => {
              const fixed = !isFocus && run.fixed.includes(slip.segmentId);
              return (
                <div className={`mi${fixed ? " fixed" : ""}`} key={i}>
                  <div className="spread"><strong>Part {partNumber(slip.segmentId)} · {slip.title}</strong>{fixed && <span className="tag ok"><Icon name="check" size="sm" /> Fixed in practice</span>}</div>
                  <SlipContext run={run} slip={slip} />
                  <div className="row">
                    <button type="button" className="btn sm voice" onClick={() => practise(slip.segmentId)}><Icon name="mic" size="sm" /> Practise this part</button>
                    <button type="button" className="btn sm" onClick={() => speak(partText(slip.segmentId))}><Icon name="volume" size="sm" /> Hear it</button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      <ScoringNote stressJudged={Boolean(run.review?.stress)} />
      <div className="sticky-foot">
        <button type="button" className="btn lg" onClick={() => navigate(`/talk/${talkId}/draft`)}>Back to Draft</button>
        <button type="button" className="btn voice lg" onClick={() => (isFocus ? practise(run.focusSegmentId!) : navigate(`/talk/${talkId}/rehearse`))}><Icon name="mic" /> {isFocus ? "Practise again" : "Rehearse again"}</button>
      </div>
    </>
  );
}
