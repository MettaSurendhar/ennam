import { useState } from "react";
import { BookOpen, Copy, Mic, Pencil, PlayCircle, Trash2 } from "lucide-react";
import type { Session } from "../api/types";
import { orderDemos } from "../lib/demos";
import { formatMinutes, updatedLabel } from "./format";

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

export function Home(props: HomeProps): React.ReactElement {
  const demos = orderDemos(props.sessions);
  const owned = props.sessions.filter((session) => session.is_demo === 0);
  const featured = demos[0];
  return (
    <main className="home">
      <section className="home-hero">
        <p className="eyebrow"><span lang="ta">எண்ணம்</span> · Ennam means “thought”</p>
        <h1>Think it in Tamil.<br /><mark>Say it in English.</mark></h1>
        <p className="home-copy">Tell Ennam what you need in Tamil, Tanglish or English. Get a talk that fits your audience, then rehearse while Ennam listens, word by word.</p>
      </section>

      <section className="home-start" aria-label="Start">
        <button className="tap-card" type="button" data-tour-target="record-talk" onClick={props.onNewTalk}>
          <span className="tap-mic" aria-hidden="true"><Mic size={30} /></span>
          <span>
            <strong>Tap and tell Ennam about your next talk</strong>
            <span>Tamil, Tanglish or English. You can type it too.</span>
          </span>
        </button>
        <div className="home-side">
          <button className="side-card" type="button" disabled={!featured} onClick={() => featured && props.onOpen(featured)}>
            <span className="side-icon" aria-hidden="true"><PlayCircle size={20} /></span>
            <span><strong>Open the demo talk</strong><span>Kavya’s project review, ready to rehearse.</span></span>
          </button>
          <button className="side-card" type="button" onClick={props.onTour}>
            <span className="side-icon" aria-hidden="true"><BookOpen size={20} /></span>
            <span><strong>Take a quick tour</strong><span>Five steps. No microphone or key needed.</span></span>
          </button>
        </div>
      </section>

      <section className="your-talks" aria-labelledby="your-talks-title">
        <div className="section-head">
          <h2 id="your-talks-title">Your talks</h2>
          <span>{owned.length ? `${owned.length} of your own, plus samples` : "Samples to start with"}</span>
        </div>
        {props.error && <p className="error" role="alert">{props.error}</p>}
        {props.loading && props.sessions.length === 0 && (
          <div className="home-skeleton" aria-label="Loading talks"><i /><i /></div>
        )}
        <ul className="talk-grid">
          {[...demos, ...owned].map((session) => <TalkCard key={session.id} session={session} {...props} />)}
        </ul>
      </section>
    </main>
  );
}

function TalkCard({ session, onOpen, onRename, onDuplicate, onDelete }: HomeProps & { session: Session }): React.ReactElement {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(session.title);
  const isSample = session.is_demo === 1;
  const meta = [isSample ? "Sample talk" : updatedLabel(session.updated_at), formatMinutes(session.target_seconds)].filter(Boolean).join(" · ");

  if (editing) {
    return (
      <li className="talk-card">
        <form
          className="talk-rename"
          onSubmit={(event) => {
            event.preventDefault();
            if (title.trim()) void onRename(session, title.trim()).then(() => setEditing(false));
          }}
        >
          <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Talk title" />
          <button className="primary" type="submit">Save</button>
          <button type="button" onClick={() => { setTitle(session.title); setEditing(false); }}>Cancel</button>
        </form>
      </li>
    );
  }

  return (
    <li className="talk-card">
      <button className="talk-card-open" type="button" onClick={() => onOpen(session)}>
        <span className="talk-avatar" aria-hidden="true">{session.title.trim().charAt(0).toUpperCase() || "E"}</span>
        <span className="talk-card-text">
          <strong>{session.title}</strong>
          <span>{meta}</span>
        </span>
        {isSample && <span className="tag">Sample</span>}
      </button>
      {!isSample && (
        <div className="talk-card-actions">
          <button className="ghost icon-only" type="button" aria-label={`Rename ${session.title}`} onClick={() => setEditing(true)}><Pencil size={16} /></button>
          <button className="ghost icon-only" type="button" aria-label={`Duplicate ${session.title}`} onClick={() => onDuplicate(session)}><Copy size={16} /></button>
          <button className="ghost icon-only danger" type="button" aria-label={`Delete ${session.title}`} onClick={() => onDelete(session)}><Trash2 size={16} /></button>
        </div>
      )}
    </li>
  );
}
