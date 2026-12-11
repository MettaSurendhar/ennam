import { useEffect, useState } from "react";
import type React from "react";

// Home's picture of what Ennam does, in three scenes with one word each (Speak, Shape, Rehearse): a Tanglish
// brief, the English line Ennam writes from it, and that line lighting up as it's said, one word missed.
const SCENES = ["Speak", "Shape", "Rehearse"] as const;
const SCENE_MS = 2600;
const BRIEF = "Final review ku oru one minute talk venum, professors munnadi…";
const LINE = ["How", "many", "students", "answer", "roll", "call", "for", "a", "friend?"];
const MISSED = 4; // "roll" is skipped, to show what a slip looks like

export function StoryLoop(): React.ReactElement {
  const [scene, setScene] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setScene((s) => (s + 1) % SCENES.length), SCENE_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <div className="story" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <ol className="story-steps" aria-label="How Ennam works">
        {SCENES.map((name, i) => (
          <li key={name}>
            <button type="button" className={i === scene ? "on" : ""} aria-current={i === scene ? "step" : undefined} onClick={() => setScene(i)}>
              <span className="n">{i + 1}</span>{name}
            </button>
          </li>
        ))}
      </ol>
      <div className="story-stage" aria-live="polite">
        {scene === 0 && <p className="story-brief" key="speak"><span className="lbl">You say</span>{BRIEF}</p>}
        {scene === 1 && <p className="story-line" key="shape"><span className="lbl">Ennam writes</span>{LINE.join(" ")}</p>}
        {scene === 2 && (
          <p className="story-line said" key="rehearse">
            <span className="lbl">Ennam listens</span>
            {LINE.map((w, i) => <span key={w + i} className={`sw${i === MISSED ? " miss" : ""}`} style={{ animationDelay: `${i * 0.18}s` }}>{w}</span>)}
            <span className="story-score" aria-label="Score 83">83</span>
          </p>
        )}
      </div>
    </div>
  );
}
