// The whole talk, marked (REHEARSAL.md §8.1): after the run, every part is shown with what went
// wrong in red — missed words, rushed pauses, rushed slow phrases, unstressed bold words, and a
// part's pace — and each mark is listed under its part with the number it was judged on.
import { PAUSE_MIN_MS, SLOW_RATIO } from "./delivery";
import { heardInstead, STRESS_DB } from "./review";
import type { FinishedRun } from "./runs";

const PACE_LOW = 100;
const PACE_HIGH = 165;
const secs1 = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

type Marks = { missed: Set<number>; slow: Set<number>; stress: Set<number>; pauses: Map<number, number | null> };

function marksOf(run: FinishedRun): Marks {
  const missed = new Set(run.report.slips.flatMap((s) => s.words.filter((i) => !run.script.words[i]!.small)));
  const slow = new Set<number>();
  for (const s of run.delivery.slows) if (s.status === "rushed") for (let i = s.mark.start; i <= s.mark.end; i++) slow.add(i);
  const stress = new Set<number>();
  for (const s of run.review?.stress ?? []) if (s.status === "rushed") for (let i = s.mark.start; i <= s.mark.end; i++) stress.add(i);
  const pauses = new Map(run.delivery.pauses.filter((p) => p.status === "rushed").map((p) => [p.mark.after, p.gapMs]));
  return { missed, slow, stress, pauses };
}

/** The notes under one part: each red mark, with what it was judged on. */
function partNotes(run: FinishedRun, seg: number): string[] {
  const words = run.script.words;
  const g = run.script.segs[seg]!;
  const inPart = (i: number): boolean => i >= g.start && i < g.end;
  const text = (a: number, b: number): string => words.slice(a, b + 1).map((w) => w.raw).join(" ").replace(/[.,;:!?]+$/, "");
  const review = run.review;
  const notes: string[] = [];
  const pace = review?.pace.find((p) => p.segmentId === g.segmentId)?.wpm ?? null;
  if (pace !== null && (pace < PACE_LOW || pace > PACE_HIGH)) {
    notes.push(`Pace: ${pace} words a minute in this part. The comfortable band is ${PACE_LOW} to ${PACE_HIGH}.`);
  }
  for (const slip of run.report.slips) {
    if (slip.segmentId !== g.segmentId) continue;
    const a = slip.words[0]!;
    const b = slip.words[slip.words.length - 1]!;
    const states = words.map((_, i) => (slip.words.includes(i) ? "bad" : "ok"));
    const heard = review?.source === "pass" ? heardInstead(review.times, states, review.heard, a, b) : "";
    notes.push(`Missed: “${slip.text}”${heard ? `. Heard instead: “${heard}”` : ". Not heard"}.`);
  }
  for (const p of run.delivery.pauses) {
    if (p.status !== "rushed" || !inPart(p.mark.after)) continue;
    notes.push(`Pause after “${text(p.mark.after, p.mark.after)}”: ${p.gapMs === null ? "none" : secs1(Math.max(0, p.gapMs))}. A full pause needs ${secs1(PAUSE_MIN_MS)}.`);
  }
  for (const s of run.delivery.slows) {
    if (s.status !== "rushed" || s.ratio === null || !inPart(s.mark.start)) continue;
    const pct = Math.round((s.ratio - 1) * 100);
    const said = pct >= 0 ? `${pct}% slower than your usual pace` : `${-pct}% faster than your usual pace`;
    notes.push(`Slow phrase “${text(s.mark.start, s.mark.end)}”: ${said}. It needs ${Math.round((SLOW_RATIO - 1) * 100)}% slower.`);
  }
  for (const s of review?.stress ?? []) {
    if (s.status !== "rushed" || s.db === null || !inPart(s.mark.start)) continue;
    const said = s.db >= 0 ? `${s.db} dB louder than the rest of its line` : `${-s.db} dB quieter than the rest of its line`;
    notes.push(`Stress on “${text(s.mark.start, s.mark.end)}”: ${said}. It needs ${STRESS_DB} dB louder.`);
  }
  return notes;
}

export function TalkReview({ run }: { run: FinishedRun }): React.ReactElement {
  const { script } = run;
  const marks = marksOf(run);
  const fromPass = run.review?.source === "pass";
  return (
    <section className="card" style={{ marginTop: 20 }} aria-labelledby="review-h">
      <div className="card-h">
        <h3 id="review-h">Your talk, marked</h3>
        <span className="faint" style={{ fontSize: 13 }}>{fromPass ? "From a careful pass on your run's recording" : "From what Ennam heard during the run"}</span>
      </div>
      <div className="rv-key" aria-hidden="true">
        <span><span className="rv-miss">word</span> missed</span>
        <span><i className="pulli miss-static" /> pause rushed</span>
        <span><span className="rv-slow">word</span> slow phrase rushed</span>
        <span><span className="rv-stress">word</span> bold word not stressed</span>
      </div>
      {script.segs.map((g, si) => {
        const notes = partNotes(run, si);
        const pace = run.review?.pace.find((p) => p.segmentId === g.segmentId)?.wpm ?? null;
        const offPace = pace !== null && (pace < PACE_LOW || pace > PACE_HIGH);
        return (
          <div className="rv-part" key={g.segmentId}>
            <div className="spread">
              <strong>Part {si + 1} · {g.title}</strong>
              {pace !== null && <span className={`tag${offPace ? " bad" : ""}`}>{pace} wpm</span>}
            </div>
            <div className="rv-text">
              {g.lines.map((line, li) => {
                const last = line.words[line.words.length - 1];
                const dot = g.lines[li + 1]?.gapBefore === true && last !== undefined;
                return (
                  <p key={li}>
                    {line.words.map((i) => {
                      const w = script.words[i]!;
                      const cls = [w.stress ? "st" : "", w.slow ? "sl" : "", marks.missed.has(i) ? "rv-miss" : "", marks.slow.has(i) ? "rv-slow" : "", marks.stress.has(i) ? "rv-stress" : ""].filter(Boolean).join(" ");
                      return <span key={i}><span className={cls || undefined}>{w.raw}</span>{" "}</span>;
                    })}
                    {dot && <i className={`pulli${marks.pauses.has(last) ? " miss-static" : ""}`} title={marks.pauses.has(last) ? "Pause rushed" : "Full pause"} />}
                  </p>
                );
              })}
            </div>
            {notes.length > 0
              ? <ul className="rv-notes">{notes.map((n, k) => <li key={k}>{n}</li>)}</ul>
              : <p className="rv-clean">Clean: every word said, and every mark held that could be judged.</p>}
          </div>
        );
      })}
    </section>
  );
}

/** What each number in the report is based on (REHEARSAL.md §8). */
export function ScoringNote({ stressJudged }: { stressJudged: boolean }): React.ReactElement {
  return (
    <details className="card rv-how" style={{ marginTop: 20 }}>
      <summary><strong>How this is scored</strong></summary>
      <ul>
        <li><strong>Accuracy (40):</strong> the share of the talk's content words you said. Small words like “the” and “a” don't count against you.</li>
        <li><strong>Key terms (15):</strong> the share of must-say terms you said in full. With no must-say terms, accuracy is out of 55.</li>
        <li><strong>Pace (15):</strong> words a minute over your speaking time, from your first word to your last. Full marks from {PACE_LOW} to {PACE_HIGH}, down to 0 at 50 words a minute outside that band.</li>
        <li><strong>Fluency (15):</strong> filler words like “um” and “like”. Full marks at 1 a minute or fewer, 0 at 6 or more.</li>
        <li><strong>Timing (15):</strong> your speaking time against the talk's target. Full marks within 15%, 0 at 50% off.</li>
        <li><strong>Pauses (not scored):</strong> at each dot, the silence from the end of the line to the start of the next. {secs1(PAUSE_MIN_MS)} or more is held.</li>
        <li><strong>Slow phrases (not scored):</strong> time per word across the phrase against your usual time per word in this run. At least {Math.round((SLOW_RATIO - 1) * 100)}% slower is held.</li>
        <li><strong>Stress (not scored):</strong> {stressJudged ? `each bold word's loudness against the other words on its line. ${STRESS_DB} dB or more louder is stressed.` : "judged from the recording when Ennam listens through Deepgram. With the browser's listening there is no recording, so it isn't judged."}</li>
      </ul>
    </details>
  );
}
