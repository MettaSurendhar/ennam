import { useEffect, useState } from "react";
import type { Session } from "../api/types";
import { orderDemos } from "../lib/demos";
import { fullRuns } from "../rehearse/runs";
import { formatMinutes, STEPS } from "../talk/model";
import { Icon } from "../ui/Icon";
import { ownsKeys } from "../prepare/useHoldSpace";
import { updatedLabel } from "./format";
import { reachedStep } from "./progress";

type HomeProps = {
  sessions: Session[];
  loading: boolean;
  error: string | null;
  onNewTalk: () => void;
  onOpen: (session: Session) => void;
  onTour: () => void;
  onRename: (session: Session, title: string) => Promise<void>;
  onDuplicate: (session: Session) => void;
  onDelete: (session: Session) => void;
};

// Home: the hero with one big mic ("Tap and tell Ennam"), the demo and the tour, and Your talks as cards.
export function Home(props: HomeProps): React.ReactElement {
  const demos = orderDemos(props.sessions);
  const owned = props.sessions.filter((s) => s.is_demo === 0);
  const featured = demos[0];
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
      <section className="hero orb-hero">
        <p className="eyebrow"><span lang="ta">எண்ணம்</span> · ennam means “thought”</p>
        <h1 className="display">Think it in Tamil.<br /><span className="hl">Say it in English.</span></h1>
        <p className="lede">Tell Ennam what you need in Tamil, Tanglish, Hindi or English. Get a talk that fits your audience, then rehearse while Ennam listens, word by word.</p>
        <button type="button" className="orb" data-tour-target="record-talk" aria-label="Tap and tell Ennam about your next talk" onClick={props.onNewTalk}>
          <Icon name="mic" size="lg" />
        </button>
        <p className="orb-cap" aria-hidden="true">Tap and tell Ennam about your talk</p>
        <p className="orb-sub">Tamil, Tanglish, Hindi or English. You can type it too.<span className="space-hint"> Or press <kbd>Space</kbd>.</span></p>
        <div className="orb-alt">
          <button type="button" className="chip" disabled={!featured} onClick={() => featured && props.onOpen(featured)}><Icon name="play" size="sm" /> Open the demo talk</button>
          <button type="button" className="chip" onClick={props.onTour}><Icon name="book" size="sm" /> Take a quick tour</button>
        </div>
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
      </section>
      <p className="note" style={{ marginTop: 28 }}><Icon name="info" size="sm" /><span>Rehearsal listens through your browser’s speech service, in Chrome or Edge. Ennam saves your scores, never your voice or your words.</span></p>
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
