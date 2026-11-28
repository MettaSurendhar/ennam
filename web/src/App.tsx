import { useEffect, useState } from "react";
import { Menu, Plus, Search, Mic, Trash2, Pencil, Copy, ArrowLeft, Pause, Square, Play } from "lucide-react";
import { api, ApiClientError } from "./api/client";
import type { Session } from "./api/types";
import { useSessions } from "./store/useSessions";
import Teleprompter from "./components/Teleprompter";
import KolamWave from "./components/KolamWave";
import { useRecorder } from "./store/useRecorder";
import { parseMarkup } from "./lib/markup";

type Tab = "Chat" | "Flow" | "Slides" | "Rehearse";

function formatUpdated(value: string): string {
  const date = new Date(`${value.replace(" ", "T")}Z`);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  return "Earlier";
}

export default function App(): React.ReactElement {
  const [tab, setTab] = useState<Tab>("Chat");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const {
    sessions, active, loading, error, status,
    loadSessions, openSession, createSession, renameSession,
    deleteSession, duplicateSession, clearStatus,
  } = useSessions();

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (!status) return;
    const timeout = window.setTimeout(clearStatus, 3000);
    return () => window.clearTimeout(timeout);
  }, [status, clearStatus]);

  const openTalk = async (session: Session) => {
    await openSession(session.id);
    setDrawerOpen(false);
  };

  const newTalk = async () => {
    const session = await createSession();
    await openSession(session.id);
    setTab("Chat");
  };

  const filtered = sessions.filter((session) =>
    session.title.toLowerCase().includes(search.toLowerCase()),
  );

  const beginRename = (session: Session) => {
    setEditingId(session.id);
    setEditingTitle(session.title);
  };

  const submitRename = async () => {
    if (!editingId || !editingTitle.trim()) return;
    await renameSession(editingId, editingTitle.trim());
    setEditingId(null);
  };

  const removeTalk = async (session: Session) => {
    if (!window.confirm(`Delete "${session.title}"?`)) return;
    await deleteSession(session.id);
  };

  const duplicateTalk = async (session: Session) => {
    const copy = await duplicateSession(session.id);
    await openSession(copy.id);
  };

  if (!active) {
    return (
      <div className="app-shell">
        <Sidebar
          sessions={filtered}
          search={search}
          setSearch={setSearch}
          drawerOpen={drawerOpen}
          setDrawerOpen={setDrawerOpen}
          newTalk={newTalk}
          openTalk={openTalk}
          editingId={editingId}
          editingTitle={editingTitle}
          setEditingTitle={setEditingTitle}
          beginRename={beginRename}
          submitRename={submitRename}
          removeTalk={removeTalk}
          duplicateTalk={duplicateTalk}
        />
        <main className="home">
          <button className="mobile-menu" type="button" aria-label="Open talks" onClick={() => setDrawerOpen(true)}>
            <Menu size={20} />
          </button>
          <section>
            <p className="eyebrow">Tamil to English</p>
            <h1>Say it in Tamil. Present it in English.</h1>
            <p className="home-copy">Turn a spoken explanation into a clear talk you can rehearse.</p>
            <div className="home-actions">
              <button className="primary" type="button" onClick={newTalk}><Mic size={18} /> Record a talk</button>
              <button type="button" onClick={() => {
                const demo = sessions.find((session) => session.is_demo === 1);
                if (demo) void openTalk(demo);
              }}>Open the demo talk</button>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
          </section>
        </main>
        <Status status={status} />
      </div>
    );
  }

  const { session, latest_flow, assets, segment_assets } = active;
  return (
    <div className="app-shell">
      <Sidebar
        sessions={filtered}
        search={search}
        setSearch={setSearch}
        drawerOpen={drawerOpen}
        setDrawerOpen={setDrawerOpen}
        newTalk={newTalk}
        openTalk={openTalk}
        editingId={editingId}
        editingTitle={editingTitle}
        setEditingTitle={setEditingTitle}
        beginRename={beginRename}
        submitRename={submitRename}
        removeTalk={removeTalk}
        duplicateTalk={duplicateTalk}
      />
      <main className="session-view">
        <header className="session-header">
          <button className="icon-button mobile-menu" type="button" aria-label="Open talks" onClick={() => setDrawerOpen(true)}>
            <Menu size={20} />
          </button>
          <button className="icon-button back-button" type="button" aria-label="Back to talks" onClick={() => useSessions.setState({ active: null })}>
            <ArrowLeft size={18} />
          </button>
          <h1 className="session-title">{session.title}</h1>
          {session.is_demo === 1 ? (
            <button type="button" onClick={() => void duplicateTalk(session)}><Copy size={16} /> Duplicate to edit</button>
          ) : (
            <button type="button" onClick={() => beginRename(session)}><Pencil size={16} /> Rename</button>
          )}
        </header>

        <nav className="tabs" aria-label="Session sections">
          {(["Chat", "Flow", "Slides", "Rehearse"] as Tab[]).map((name) => (
            <button
              key={name}
              type="button"
              className={tab === name ? "active" : ""}
              aria-current={tab === name ? "page" : undefined}
              onClick={() => setTab(name)}
            >
              {name}
            </button>
          ))}
        </nav>

        <section className="active-tab" aria-live="polite">
          {tab === "Chat" && <ChatTab active={active} />}
          {tab === "Flow" && latest_flow && <FlowTab flow={latest_flow.flow} assets={assets} assignments={segment_assets} />}
          {tab === "Flow" && !latest_flow && <EmptyTab title="No talk yet" copy="Record a talk and create the script." />}
          {tab === "Slides" && <SlidesTab assets={assets} />}
          {tab === "Rehearse" && latest_flow && <RehearseTab flow={latest_flow.flow} assets={assets} assignments={segment_assets} sessionId={session.id} versionId={latest_flow.id} readOnly={session.is_demo === 1} />}
          {tab === "Rehearse" && !latest_flow && <EmptyTab title="Nothing to rehearse" copy="Create a talk before opening the rehearsal stage." />}
        </section>
      </main>
      <Status status={status || (loading ? "Loading" : "")} />
    </div>
  );
}

type SidebarProps = {
  sessions: Session[];
  search: string;
  setSearch: (value: string) => void;
  drawerOpen: boolean;
  setDrawerOpen: (value: boolean) => void;
  newTalk: () => Promise<void>;
  openTalk: (session: Session) => Promise<void>;
  editingId: string | null;
  editingTitle: string;
  setEditingTitle: (value: string) => void;
  beginRename: (session: Session) => void;
  submitRename: () => Promise<void>;
  removeTalk: (session: Session) => Promise<void>;
  duplicateTalk: (session: Session) => Promise<void>;
};

function Sidebar(props: SidebarProps): React.ReactElement {
  const demos = props.sessions.filter((session) => session.is_demo === 1);
  const owned = props.sessions.filter((session) => session.is_demo === 0);
  return (
    <>
      {props.drawerOpen && <button className="drawer-scrim" aria-label="Close talks" onClick={() => props.setDrawerOpen(false)} />}
      <aside className={`sidebar ${props.drawerOpen ? "open" : ""}`}>
        <div className="rail-heading">
          <h2>Talks</h2>
          <button className="icon-button" type="button" aria-label="Close talks" onClick={() => props.setDrawerOpen(false)}>×</button>
        </div>
        <button className="primary new-talk" type="button" onClick={() => void props.newTalk()}><Plus size={18} /> New talk</button>
        <label className="search">
          <Search size={16} />
          <span className="sr-only">Search talks</span>
          <input value={props.search} onChange={(event) => props.setSearch(event.target.value)} placeholder="Search" />
        </label>
        <SessionGroup
          {...props}
          title="Earlier"
          sessions={[...owned.filter((session) => formatUpdated(session.updated_at) === "Earlier")]}
        />
        <SessionGroup
          {...props}
          title="Today"
          sessions={[...owned.filter((session) => formatUpdated(session.updated_at) === "Today")]}
        />
        {demos.length > 0 && (
          <SessionGroup {...props} title="Demo talks" sessions={demos} />
        )}
        {props.sessions.length === 0 && <p className="empty-list">No talks yet. Record one in Tamil, English or both.</p>}
      </aside>
    </>
  );
}

function SessionGroup(props: SidebarProps & { title: string; sessions: Session[] }): React.ReactElement {
  if (props.sessions.length === 0) return <></>;
  return (
    <section className="session-group">
      <h3>{props.title}</h3>
      {props.sessions.map((session) => (
        <div className="session-row" key={session.id}>
          {props.editingId === session.id ? (
            <form onSubmit={(event) => { event.preventDefault(); void props.submitRename(); }}>
              <input
                autoFocus
                value={props.editingTitle}
                onChange={(event) => props.setEditingTitle(event.target.value)}
                aria-label="Talk title"
              />
            </form>
          ) : (
            <button className="session-link" type="button" onClick={() => void props.openTalk(session)}>
              <span>{session.title}</span>
              {session.is_demo === 1 && <span className="demo-badge">Demo</span>}
            </button>
          )}
          {props.editingId !== session.id && session.is_demo === 0 && (
            <div className="session-actions">
              <button type="button" aria-label={`Rename ${session.title}`} onClick={() => props.beginRename(session)}><Pencil size={14} /></button>
              <button type="button" aria-label={`Delete ${session.title}`} className="danger" onClick={() => void props.removeTalk(session)}><Trash2 size={14} /></button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}

function Status({ status }: { status: string }): React.ReactElement {
  return <div className="aria-status" role="status" aria-live="polite">{status}</div>;
}

function EmptyTab({ title, copy }: { title: string; copy: string }): React.ReactElement {
  return <section className="empty-tab"><h2>{title}</h2><p>{copy}</p></section>;
}

function ChatTab({ active }: { active: import("./api/types").SessionDetail }): React.ReactElement {
  const transcript = active.messages.find((message) => message.kind === "transcript");
  const recorder = useRecorder();
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [targetMinutes, setTargetMinutes] = useState(
    active.session.target_seconds ? Math.round(active.session.target_seconds / 60) : 3,
  );
  const [savedTranscript, setSavedTranscript] = useState(
    transcript?.content ?? recorder.transcript,
  );
  const readOnly = active.session.is_demo === 1;

  useEffect(() => {
    if (!recorder.transcript) setSavedTranscript(transcript?.content ?? "");
  }, [active.session.id, transcript?.content]);

  useEffect(() => {
    if (recorder.transcript) setSavedTranscript(recorder.transcript);
  }, [recorder.transcript]);

  const elapsedSeconds = Math.floor(recorder.elapsedMs / 1000);
  const elapsed = `${Math.floor(elapsedSeconds / 60)}:${(elapsedSeconds % 60).toString().padStart(2, "0")}`;

  const saveTranscript = async () => {
    const text = savedTranscript.trim();
    if (!text || readOnly) return;
    await api.setTargetSeconds(active.session.id, targetMinutes * 60);
    await api.addMessage(active.session.id, {
      role: "user",
      kind: "transcript",
      content: text,
      meta: {
        duration_ms: recorder.elapsedMs,
        lang: recorder.language,
      },
    });
    await useSessions.getState().openSession(active.session.id);
  };

  const createTalk = async () => {
    const text = (transcript?.content ?? savedTranscript).trim();
    if (!text) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      await api.generateTalk(active.session.id, {
        transcript: text,
        target_seconds: targetMinutes * 60,
      });
      await useSessions.getState().openSession(active.session.id);
      useSessions.setState({ status: "Talk created" });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "KEY_NOT_SET") {
        setGenerateError("No AI key is set, so I can't create the talk. Open the demo talk to see an example, or add LLM_API_KEY and restart the app.");
      } else {
        setGenerateError(error instanceof Error ? error.message : "The talk could not be created.");
      }
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="chat-layout">
      {generateError && <div className="key-banner" role="alert">{generateError}</div>}
      <div className="message-timeline">
        {transcript ? (
          <article className="message user-message">
            <p>{transcript.content}</p>
            {!active.latest_flow && <button className="primary" type="button" disabled={generating} onClick={() => void createTalk()}>
              {generating ? "Creating talk…" : "Create my talk"}
            </button>}
          </article>
        ) : <EmptyTab title="No transcript yet" copy="Record or paste an explanation to begin." />}
        {active.latest_flow && (
          <article className="message generated-message">
            <strong>{active.latest_flow.flow.title}</strong>
            <p>{active.latest_flow.flow.segments.length} segments · {active.latest_flow.flow.target_seconds ? `${Math.round(active.latest_flow.flow.target_seconds / 60)} min` : "No target"}</p>
          </article>
        )}
      </div>
      {!readOnly && (
        <section className="recorder-editor" aria-label="Transcript recorder">
          {recorder.supported ? (
            <>
              <KolamWave level={recorder.level} />
              <div className="recording-status">
                <strong>{recorder.status === "recording" ? "Recording" : recorder.status === "paused" ? "Paused" : recorder.status === "stopped" ? "Stopped" : "Ready"}</strong>
                <time className="timer">{elapsed}</time>
              </div>
              <div className="language-toggle" aria-label="Recognition language">
                <button type="button" className={recorder.language === "ta-IN" ? "active" : ""} aria-pressed={recorder.language === "ta-IN"} onClick={() => recorder.setLanguage("ta-IN")}>தமிழ்</button>
                <button type="button" className={recorder.language === "en-IN" ? "active" : ""} aria-pressed={recorder.language === "en-IN"} onClick={() => recorder.setLanguage("en-IN")}>English</button>
              </div>
              <div className="record-controls">
                {recorder.status !== "recording" && recorder.status !== "paused" && (
                  <button className="record-button" type="button" aria-label="Record" onClick={() => void recorder.start()}><Mic size={20} /> Record</button>
                )}
                {recorder.status === "recording" && (
                  <button type="button" aria-label="Pause recording" onClick={recorder.pause}><Pause size={18} /> Pause</button>
                )}
                {recorder.status === "paused" && (
                  <button type="button" aria-label="Resume recording" onClick={recorder.resume}><Play size={18} /> Resume</button>
                )}
                {(recorder.status === "recording" || recorder.status === "paused") && (
                  <button type="button" aria-label="Stop recording" onClick={recorder.stop}><Square size={18} /> Stop</button>
                )}
              </div>
              {recorder.status !== "idle" && recorder.transcript && (
                <div className="live-transcript" aria-live="polite">{recorder.transcript}</div>
              )}
              {recorder.lowConfidence.length > 0 && (
                <p className="low-confidence">Check: {recorder.lowConfidence.map((phrase) => <mark key={phrase}>{phrase}</mark>)}</p>
              )}
            </>
          ) : (
            <p className="speech-notice" role="status">This browser can't record speech. Paste or type your explanation instead, or open the app in Chrome.</p>
          )}
          {recorder.error && <p className="error" role="alert">{recorder.error}</p>}
          <label htmlFor="transcript">Transcript</label>
          <textarea
            id="transcript"
            value={savedTranscript}
            onChange={(event) => recorder.setTranscript(event.target.value)}
            placeholder="Type or paste your explanation..."
            rows={7}
          />
          <div className="transcript-actions">
            <label className="target-stepper">Target time
              <input type="number" min="1" max="15" value={targetMinutes} onChange={(event) => setTargetMinutes(Math.min(15, Math.max(1, Number(event.target.value))))} />
              <span>minutes</span>
            </label>
            <button className="primary" type="button" disabled={!savedTranscript.trim()} onClick={() => void saveTranscript()}>Save transcript</button>
            {!active.latest_flow && <button type="button" disabled={!savedTranscript.trim() || generating} onClick={() => void createTalk()}>
              {generating ? "Creating talk…" : "Create my talk"}
            </button>}
          </div>
        </section>
      )}
    </div>
  );
}

function renderFlowText(text: string): React.ReactElement[] {
  const parsed = parseMarkup(text);
  if (!parsed.ok) return [<span key="plain">{text}</span>];
  return parsed.tokens.map((token, index) => {
    if (token.type === "text") return <span key={`text-${index}`}>{token.text}</span>;
    if (token.type === "stress") return <strong className="stress-word" key={`stress-${index}`}>{token.text}</strong>;
    if (token.type === "slow") return <span className="slow-word" key={`slow-${index}`}>{token.text}</span>;
    if (token.type === "shortPause") return <span className="flow-short-pause" key={`pause-${index}`} aria-label="short pause">/</span>;
    return <span className="flow-long-pause" key={`pause-${index}`} aria-label="long pause">//</span>;
  });
}

function FlowTab({
  flow,
  assets,
  assignments,
}: {
  flow: import("./api/types").Flow;
  assets: import("./api/types").Asset[];
  assignments: { session_id: string; segment_id: string; asset_id: string }[];
}): React.ReactElement {
  return (
    <div className="flow-layout">
      {flow.questions.length > 0 && (
        <section className="questions">
          <h2>Check before presenting</h2>
          <div>{flow.questions.map((question) => <span key={question}>{question}</span>)}</div>
        </section>
      )}
      <ol className="segments">
        {flow.segments.map((segment, index) => {
          const assetId = assignments.find((item) => item.segment_id === segment.id)?.asset_id;
          const asset = assets.find((item) => item.id === assetId);
          const flag = flow.flags.find((item) => item.segment_id === segment.id);
          return (
            <li key={segment.id}>
              <span className="segment-number">{index + 1}</span>
              <div>
                <div className="segment-heading">
                  <h2>{segment.title}</h2>
                  <span className={`pace ${segment.delivery.pace}`}>{segment.delivery.pace}</span>
                </div>
                <p className="segment-text">{renderFlowText(segment.text)}</p>
                <p className="cue">Cue: {segment.delivery.cue}</p>
                {flag && <button type="button" className="check-tag" title={flag.note}>Check this</button>}
              </div>
              {asset && <img src={api.assetUrl(asset.id)} alt={asset.label ?? asset.filename} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function SlidesTab({ assets }: { assets: import("./api/types").Asset[] }): React.ReactElement {
  return (
    <div className="slides-layout">
      <section className="drop-zone">
        <strong>Drop images or a PDF.</strong>
        <p>Exporting your deck as PDF keeps it looking right.</p>
      </section>
      {assets.length > 0 && (
        <div className="slide-strip">
          {assets.map((asset) => (
            <article key={asset.id}>
              <img src={api.assetUrl(asset.id)} alt={asset.label ?? asset.filename} />
              <input defaultValue={asset.label ?? ""} aria-label={`Label for ${asset.filename}`} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function RehearseTab({
  flow,
  assets,
  assignments,
  sessionId,
  versionId,
  readOnly,
}: {
  flow: import("./api/types").Flow;
  assets: import("./api/types").Asset[];
  assignments: { session_id: string; segment_id: string; asset_id: string }[];
  sessionId: string;
  versionId: string;
  readOnly: boolean;
}): React.ReactElement {
  return <Teleprompter flow={flow} assets={assets} assignments={assignments} sessionId={sessionId} versionId={versionId} readOnly={readOnly} />;
}
