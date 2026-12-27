import { useEffect, useState } from "react";
import type { Session } from "../api/types";
import { orderDemos } from "../lib/demos";
import { fullRuns } from "../rehearse/runs";
import { formatMinutes, STEPS } from "../talk/model";
import { Icon } from "../ui/Icon";
import { ownsKeys } from "../prepare/useHoldSpace";
import { updatedLabel } from "./format";
import { MicMorph } from "./MicMorph";
import { StoryLoop } from "./StoryLoop";
import { reachedStep } from "./progress";
import { UsageLine } from "../usage/UsageLine";

type HomeProps = {
  sessions: Session[];
  loading: boolean;
  error: string | null;
  onNewTalk: () => void;
  /** A new talk that opens ready to type the brief. */
  onTypeTalk: () => void;
  /** "Paste my script": your own words, straight to rehearsal. */
  onPasteScript: () => void;
  /** "Your talk": a talk you already have, part by part, then rehearsed or heard. */
  onOwnTalk: (goal: "rehearse" | "listen") => void;
  /** "Watch the demo": the journey plays by itself on a demo talk. */
  onWatchDemo: () => void;
  onOpen: (session: Session) => void;
  onRename: (session: Session, title: string) => Promise<void>;
  onDuplicate: (session: Session) => void;
  onDelete: (session: Session) => void;
};

// Home: a line to remember (Speak. Shape. Rehearse.), the big mic that turns into Ennam's mark and back, a
// three-scene picture of what Ennam does, the demo and Type, then Your talks as cards. The tour is in More.
export function Home(props: HomeProps): React.ReactElement {
  const demos = orderDemos(props.sessions);
  const owned = props.sessions.filter((s) => s.is_demo === 0);
  // Space does what the big mic does: start a new talk (then hold Space on Prepare to talk).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const onControl = event.target instanceof Element && event.target.closest("button, a, summary") !== null;
      if (event.code !== "Space" || event.repeat || ownsKeys(event.target) || onControl || document.querySelector(".tour, .overlay")) return;
      event.preventDefault();
      props.onNewTalk();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props.onNewTalk]);
  return (
    <>
      <section className="hero home-hero">
        <p className="eyebrow"><span lang="ta">எண்ணம்</span> · Think it in Tamil. Present it in English.</p>
        <h1 className="display home-h">Speak. <span className="hl">Shape.</span> Rehearse.</h1>
        <div className="home-row">
          <div className="home-mic">
            <button type="button" className="orb" data-tour-target="record-talk" aria-label="Tap and tell Ennam about your next talk" onClick={props.onNewTalk}>
              <MicMorph />
            </button>
            <p className="orb-cap" aria-hidden="true">Tap and tell Ennam about your talk</p>
            <p className="orb-sub">Your voice isn’t kept. Works best in Chrome or Edge.</p>
          </div>
          <StoryLoop />
        </div>
        <div className="orb-alt">
          <button type="button" className="chip strong" onClick={props.onWatchDemo}><Icon name="play" size="sm" /> Watch the demo</button>
          <button type="button" className="chip" onClick={props.onTypeTalk}><Icon name="type" size="sm" /> Type instead</button>
        </div>
        <div className="own-entry" role="group" aria-labelledby="own-entry-h">
          <p id="own-entry-h">Already have your talk?</p>
          <div className="own-entry-row">
            <button type="button" className="chip strong" onClick={() => props.onOwnTalk("rehearse")}><Icon name="mic" size="sm" /> Rehearse my talk</button>
            <button type="button" className="chip strong" onClick={() => props.onOwnTalk("listen")}><Icon name="volume" size="sm" /> Listen to my talk</button>
            <button type="button" className="chip" onClick={props.onPasteScript}><Icon name="file" size="sm" /> Paste my script</button>
          </div>
        </div>
        <UsageLine />
      </section>
      <section>
        <div className="spread" style={{ marginBottom: 14 }}>
          <h2 style={{ fontSize: 22, fontStretch: "110%", letterSpacing: "-.02em" }}>Your talks</h2>
          <span className="faint" style={{ fontSize: 14 }}>{owned.length ? `${owned.length} of your own, plus samples` : "Samples to start with"}</span>
        </div>
        {props.error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{props.error}</span></div>}
        {props.loading && props.sessions.length === 0 && <div style={{ display: "grid", gap: 10, maxWidth: 420 }}><div className="skel" /><div className="skel" style={{ width: "70%" }} /></div>}
        <div className="talk-grid">
          {[...demos, ...owned].map((s) => <TalkCard key={s.id} session={s} {...props} />)}
        </div>
        <p className="privacy">Your voice isn’t kept. Your briefs and talks are saved, and show only in this browser. To see them elsewhere, open ⋯ and choose “Use on another device”. Ennam counts visits and rehearsals, never your words.</p>
      </section>
    </>
  );
}

function TalkCard({ session, onOpen, onRename, onDuplicate, onDelete }: HomeProps & { session: Session }): React.ReactElement {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(session.title);
  const sample = session.is_demo === 1;
  const reached = reachedStep(session.id);
  const runs = fullRuns(session.id);
  const last = runs[runs.length - 1]?.score;
  const meta = [sample ? "Read only" : updatedLabel(session.updated_at), formatMinutes(session.target_seconds)].filter(Boolean).join(" · ");

  if (editing) {
    return (
      <div className="talk-card">
        <form className="talk-rename" onSubmit={(e) => { e.preventDefault(); if (title.trim()) void onRename(session, title.trim()).then(() => setEditing(false)); }}>
          <input className="input" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Talk title" />
          <button type="submit" className="btn primary">Save</button>
          <button type="button" className="btn ghost" onClick={() => { setTitle(session.title); setEditing(false); }}>Cancel</button>
        </form>
      </div>
    );
  }
  return (
    <article className="talk-card">
      <button type="button" className="tc-open" aria-label={`Open ${session.title}`} onClick={() => onOpen(session)} />
      <span className="tc-top">
        <span className="avatar">{session.title.trim().charAt(0).toUpperCase() || "E"}</span>
        <span className="tc-who"><strong>{sample ? "Sample talk" : "Your talk"}</strong><small>{meta}</small></span>
        {sample && <span className="tag">Sample</span>}
      </span>
      <strong className="tc-title">{session.title}</strong>
      <span className="tc-foot">
        <span className="mini" aria-label="Progress">{STEPS.map((s, i) => <span key={s.id} style={{ display: "contents" }}>{i > 0 && <i />}<b className={i <= reached ? "on" : ""} /></span>)}</span>
        <span>At {STEPS[reached]?.label}</span>
        {last !== undefined && <span className="score-pill"><Icon name="target" size="sm" /> {last}</span>}
      </span>
      {!sample && (
        <div className="tc-actions">
          <button type="button" className="icon-btn" aria-label={`Rename ${session.title}`} onClick={() => setEditing(true)}><Icon name="pencil" size="sm" /></button>
          <button type="button" className="icon-btn" aria-label={`Duplicate ${session.title}`} onClick={() => onDuplicate(session)}><Icon name="copy" size="sm" /></button>
          <button type="button" className="icon-btn" aria-label={`Delete ${session.title}`} onClick={() => onDelete(session)}><Icon name="trash" size="sm" /></button>
        </div>
      )}
    </article>
  );
}
