// The whole talk, marked (REHEARSAL.md §8.1): after the run, every part is shown with what went
// wrong in red — missed words, rushed pauses, rushed slow phrases, unstressed bold words, and a
// part's pace. Missed words and pace are listed under the part; every line not said as marked gets
// its own card (§8.2), with its numbers, your pitch line, and your voice beside a model's.
import { PAUSE_MIN_MS, SLOW_RATIO } from "./delivery";
import { LineCoach, lineIssues } from "./LineCoach";
import { MONOTONE_ST, STRESS_ST, TRAIL_DB } from "./prosody";
import { heardInstead, STRESS_DB } from "./review";
import { PACE_HIGH, PACE_LOW, paceWord } from "./pace";
import type { FinishedRun } from "./runs";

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

/** The notes under one part: its pace, and the words missed. */
function partNotes(run: FinishedRun, seg: number): string[] {
  const words = run.script.words;
  const g = run.script.segs[seg]!;
  const review = run.review;
  const notes: string[] = [];
  const pace = review?.pace.find((p) => p.segmentId === g.segmentId);
  if (pace?.wpm != null && pace.secs !== null && pace.calmSecs !== null && paceWord(pace.wpm) !== "Good pace") {
    notes.push(`${paceWord(pace.wpm)}: this part took you ${pace.secs} s. At a calm pace it takes about ${Math.round(pace.calmSecs)} s.`);
  }
  for (const slip of run.report.slips) {
    if (slip.segmentId !== g.segmentId) continue;
    const a = slip.words[0]!;
    const b = slip.words[slip.words.length - 1]!;
    const states = words.map((_, i) => (slip.words.includes(i) ? "bad" : "ok"));
    const heard = review?.source === "pass" ? heardInstead(review.times, states, review.heard, a, b) : "";
    notes.push(`Missed: “${slip.text}”${heard ? `. Heard instead: “${heard}”` : ". Not heard"}.`);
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
        <span className="faint" style={{ fontSize: 13 }}>{fromPass ? "From a careful pass on your run's recording" : `From what Ennam heard during the run${run.review?.why ? `: ${run.review.why}` : ""}`}</span>
      </div>
      <div className="rv-key" aria-hidden="true">
        <span><span className="rv-miss">word</span> missed</span>
        <span><i className="pulli miss-static" /> pause rushed</span>
        <span><span className="rv-slow">word</span> slow phrase rushed</span>
        <span><span className="rv-stress">word</span> bold word not stressed</span>
      </div>
      {script.segs.map((g, si) => {
        const notes = partNotes(run, si);
        const coached = g.lines.flatMap((line) => {
          const prosody = run.review?.lines?.find((l) => l.words[0] === line.words[0]);
          const issues = lineIssues(run, line.words, prosody);
          return issues.length ? [{ words: line.words, issues, prosody }] : [];
        });
        const pace = run.review?.pace.find((p) => p.segmentId === g.segmentId)?.wpm ?? null;
        const offPace = pace !== null && paceWord(pace) !== "Good pace";
        return (
          <div className="rv-part" key={g.segmentId}>
            <div className="spread">
              <strong>Part {si + 1} · {g.title}</strong>
              {pace !== null && <span className={`tag${offPace ? " bad" : " ok"}`}>{paceWord(pace)}</span>}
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
            {notes.length > 0 && <ul className="rv-notes">{notes.map((n, k) => <li key={k}>{n}</li>)}</ul>}
            {coached.map((c) => <LineCoach key={c.words[0]} run={run} words={c.words} issues={c.issues} prosody={c.prosody} />)}
            {notes.length === 0 && coached.length === 0 && <p className="rv-clean">Clean: every word said, and every mark held that could be judged.</p>}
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
        <li><strong>Pace (15):</strong> how fast you spoke, from your first word to your last, against a calm pace. Full marks anywhere from a little slower to a little faster than calm ({PACE_LOW} to {PACE_HIGH} words a minute; calm is about 130, a little over 2 words a second). Each part shows "Too fast", "Good pace" or "Too slow", with the time it took you and the time a calm pace takes.</li>
        <li><strong>Fluency (15):</strong> filler words like “um” and “like”. Full marks at 1 a minute or fewer, 0 at 6 or more.</li>
        <li><strong>Timing (15):</strong> your speaking time against the talk's target. Full marks within 15%, 0 at 50% off.</li>
        <li><strong>Pauses (not scored):</strong> at each dot, the silence from the end of the line to the start of the next. {secs1(PAUSE_MIN_MS)} or more is held.</li>
        <li><strong>Slow phrases (not scored):</strong> time per word across the phrase against your usual time per word in this run. At least {Math.round((SLOW_RATIO - 1) * 100)}% slower is held.</li>
        <li><strong>Stress (not scored):</strong> {stressJudged ? `each bold word against the other words on its line: ${STRESS_DB} dB louder or ${STRESS_ST} semitones higher is stressed.` : "judged from the recording when Ennam listens through Deepgram. With the browser's listening there is no recording, so it isn't judged."}</li>
        <li><strong>Flat lines (not scored):</strong> {stressJudged ? `how far your pitch moves across a line (from its 10th to its 90th percentile). Less than ${MONOTONE_ST} semitones is flat.` : "judged from the recording, with Deepgram."}</li>
        <li><strong>Trailing off (not scored):</strong> {stressJudged ? `a sentence's last word ${TRAIL_DB} dB or more quieter than the rest of its line.` : "judged from the recording, with Deepgram."}</li>
      </ul>
    </details>
  );
}
