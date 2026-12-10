import { Icon } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";

export const PRIVACY_LINE = "Ennam listens through your browser's speech service. It saves your scores, never your voice or your words.";
export const DEEPGRAM_PRIVACY_LINE = "Ennam listens through Deepgram: your voice streams from this browser to Deepgram to become words. It saves your scores, never your voice or your words.";
export const GROQ_PRIVACY_LINE = "Ennam listens through Groq: short clips of your voice go to Groq, through this app's server, to become words. It saves your scores, never your voice or your words.";

export function LegendRows(): React.ReactElement {
  return (
    <div className="lg-rows">
      <div className="lg-row"><span className="lg-ex"><b className="st">five minutes</b></span><span>Stress. Say it with weight.</span></div>
      <div className="lg-row"><span className="lg-ex"><span className="sl">still wrong</span></span><span>Wider letters: slow down.</span></div>
      <div className="lg-row"><span className="lg-ex" style={{ fontSize: 14, lineHeight: 1.4 }}>It wastes time,<br />and the register…</span><span>New line: a short pause.</span></div>
      <div className="lg-row"><span className="lg-ex">trust.<i className="pulli" /></span><span>Dot: breathe and look up.</span></div>
    </div>
  );
}

// The "i" sheet (DESIGN.md §8): the marks, the stage colours, how the score works, and the privacy line.
export function LegendSheet({ onClose }: { onClose: () => void }): React.ReactElement {
  return (
    <Sheet title="What the marks mean" onClose={onClose}>
      <p className="muted">Ennam writes how to say it into the text itself.</p>
      <h3>In Flow</h3>
      <div className="lgd">
        <div><span className="ex"><b className="st">five minutes</b></span><span>Stress. Heavier words carry your point; say them with weight.</span></div>
        <div><span className="ex"><span className="sl">still wrong</span></span><span>Slow down. Wider letters mean a slower pace.</span></div>
        <div><span className="ex" style={{ fontSize: 15, lineHeight: 1.45 }}>It wastes time,<br />and the register…</span><span>A new line is a short pause: half a breath.</span></div>
        <div><span className="ex">you can trust.<i className="pulli" /></span><span>The marigold dot is a full pause. Stop, breathe, look at your audience.</span></div>
        <div><span className="ex direction" style={{ margin: 0 }}><Icon name="eye" size="sm" /><span>Smile at the panel</span></span><span>Ennam’s coaching note for that part.</span></div>
        <div><span><span className="role" data-r="Hook">Hook</span></span><span>The job of each part: hook, problem, solution, proof, impact, next, close.</span></div>
      </div>
      <h3>While you rehearse</h3>
      <div className="lgd">
        <div><span className="ex stagey">coming up</span><span>Bright white: what to say next.</span></div>
        <div><span className="ex stagey"><span style={{ background: "var(--you)", color: "var(--on-you)", borderRadius: 6, padding: "0 5px" }}>here</span></span><span>The marigold block is where you are.</span></div>
        <div><span className="ex stagey" style={{ color: "var(--stage-said)" }}>said</span><span>Words fill with marigold as you say them.</span></div>
        <div><span className="ex stagey" style={{ color: "var(--stage-miss)", textDecoration: "underline wavy", textUnderlineOffset: 6 }}>missed</span><span>Missed or said differently, once you move past it or leave the line. Small words like “the” never turn red; if you skip one it goes dim. Say it again and it fills with marigold.</span></div>
        <div><span className="ex stagey">trust.<i className="pulli" style={{ background: "var(--stage-miss)" }} /></span><span>The dot turns red when you run straight through a full pause.</span></div>
        <div><span className="ex stagey" style={{ fontStretch: "125%", textDecoration: "underline dashed var(--stage-miss)", textUnderlineOffset: 8 }}>still wrong</span><span>A red dashed line: you rushed a phrase marked to slow down.</span></div>
        <div><span className="ex"><b className="st">weight</b></span><span>Stress isn’t judged yet: Ennam hears your words, not how strongly you say them.</span></div>
      </div>
      <h3>How the score works</h3>
      <div className="lgd">
        <div><span className="ex">Accuracy · 40</span><span>Every content word said (55 when the talk has no must-say terms).</span></div>
        <div><span className="ex">Key terms · 15</span><span>Every must-say term said in full.</span></div>
        <div><span className="ex">Pace · 15</span><span>100 to 165 words a minute.</span></div>
        <div><span className="ex">Fluency · 15</span><span>1 filler word a minute or fewer.</span></div>
        <div><span className="ex">Timing · 15</span><span>Within 15% of your target time.</span></div>
      </div>
      <p className="note"><Icon name="info" size="sm" /><span>{PRIVACY_LINE}</span></p>
    </Sheet>
  );
}
