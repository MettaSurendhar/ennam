import { useEffect } from "react";
import type { NavigateFunction } from "react-router-dom";
import { api } from "../api/client";
import { dontKeep } from "../keep/keep";
import { useRecorder } from "../store/useRecorder";
import { useSessions } from "../store/useSessions";
import { Icon } from "../ui/Icon";
import { DemoStopped, setPaused, stage, stopDemo, useDemo } from "./director";
import { installFakes, removeFakes } from "./fakes";
import { playDemo } from "./steps";

/** "Watch the demo": a fresh demo talk, then the journey plays by itself. */
export async function startDemo(navigate: NavigateFunction): Promise<void> {
  if (useDemo.getState().on) return;
  useDemo.setState({ on: true, paused: false, caption: "Opening the demo talk…" });
  const s = stage();
  try {
    await installFakes();
    const { session } = await api.demoPlay();
    dontKeep(session.id);
    navigate(`/talk/${session.id}/prepare`);
    await playDemo(s);
    // A finished demo ends where yours begins: Home, with the big mic.
    navigate("/");
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (error) {
    if (!(error instanceof DemoStopped) || error.message) {
      useSessions.setState({ status: error instanceof Error && error.message ? `The demo stopped: ${error.message}` : "The demo stopped." });
    }
  } finally {
    try { s.alive(); stopDemo(); } catch { /* already stopped */ }
    removeFakes();
    // Stopped while "speaking": nothing half-recorded is left behind.
    const recorder = useRecorder.getState();
    if (recorder.status === "recording" || recorder.status === "paused") recorder.reset();
    useDemo.setState((st) => ({ cursor: { ...st.cursor, shown: false } }));
  }
}

// The demo's cursor, its caption, and Pause and Stop. A shield keeps stray clicks off the screens while it plays.
export function DemoPlayer(): React.ReactElement | null {
  const { on, paused, caption, cursor } = useDemo();
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); stopDemo(); }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [on]);
  if (!on) return null;
  return (
    <div className="demo-ui">
      <div className="demo-shield" aria-hidden="true" onClick={() => setPaused(!paused)} />
      {cursor.shown && (
        <svg className={`demo-cursor${cursor.down ? " down" : ""}`} style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 2.5 19 13l-6.6 1.3 3.8 7.2-2.9 1.5-3.8-7.3L4 20z" />
        </svg>
      )}
      <div className="demo-bar" role="region" aria-label="Demo">
        <span className="demo-tag"><i /> Demo</span>
        <p className="demo-cap" aria-live="polite">{paused ? "Paused" : caption}</p>
        <button type="button" className="icon-btn" aria-label={paused ? "Resume the demo" : "Pause the demo"} onClick={() => setPaused(!paused)}>
          <Icon name={paused ? "play" : "pause"} size="sm" />
        </button>
        <button type="button" className="icon-btn" aria-label="Stop the demo" onClick={stopDemo}><Icon name="x" size="sm" /></button>
      </div>
    </div>
  );
}
