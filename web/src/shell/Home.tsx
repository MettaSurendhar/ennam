import { useState } from "react";
import type { Session } from "../api/types";
import { orderDemos } from "../lib/demos";
import { fullRuns } from "../rehearse/runs";
import { formatMinutes, STEPS } from "../talk/model";
import { Icon } from "../ui/Icon";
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

// Home, from the mock: the hero, "Tap and tell Ennam", two tiles, and Your talks as cards.
export function Home(props: HomeProps): React.ReactElement {
  const demos = orderDemos(props.sessions);
  const owned = props.sessions.filter((s) => s.is_demo === 0);
  const featured = demos[0];
  return (
    <>
      <section className="hero">
        <p className="eyebrow"><span lang="ta">எண்ணம்</span> · ennam means “thought”</p>
        <h1 className="display">Think it in Tamil.<br /><span className="hl">Say it in English.</span></h1>
        <p className="lede">Tell Ennam what you need in Tamil, Tanglish, Hindi or English. Get a talk that fits your audience, then rehearse while Ennam listens, word by word.</p>
      </section>
      <section className="start-grid">
        <button type="button" className="start-voice" data-tour-target="record-talk" onClick={props.onNewTalk}>
          <span className="mic" aria-hidden="true"><Icon name="mic" size="lg" /></span>
          <span><strong>Tap and tell Ennam about your next talk</strong><small>Tamil, Tanglish, Hindi or English. You can type it too.</small></span>
        </button>
        <div className="start-alt">
          <button type="button" className="tile" disabled={!featured} onClick={() => featured && props.onOpen(featured)}>
            <span className="ti"><Icon name="play" /></span>
            <span><strong>Open the demo talk</strong><small>Kavya’s project review, ready to rehearse.</small></span>
          </button>
          <button type="button" className="tile" onClick={props.onTour}>
            <span className="ti"><Icon name="book" /></span>
            <span><strong>Take a quick tour</strong><small>Five steps. No microphone or key needed.</small></span>
          </button>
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
