import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { SessionDetail } from "../api/types";
import { backStep } from "../slides/Files";
import { formatMinutes, STEPS, type Step } from "../talk/model";
import { Icon } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";

type ExportFormat = "md" | "txt" | "json";

// The mock's talk header: crumb, title, details, actions, and the steps on a curved thread.
export function TalkHead({ detail, step, hasRun, onRename, onDuplicate, onExport }: {
  detail: SessionDetail;
  step: Step;
  hasRun: boolean;
  onRename: (title: string) => Promise<void>;
  onDuplicate: () => void;
  onExport: (format: ExportFormat | "print") => void;
}): React.ReactElement {
  const navigate = useNavigate();
  const { session, latest_flow } = detail;
  const sample = session.is_demo === 1;
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(session.title);
  const [exporting, setExporting] = useState(false);
  const parts = latest_flow?.flow.segments.length ?? 0;
  const meta = latest_flow
    ? [formatMinutes(latest_flow.flow.target_seconds ?? session.target_seconds) && `${formatMinutes(latest_flow.flow.target_seconds ?? session.target_seconds)} talk`, `${parts} parts`, sample ? "Sample, read only" : ""].filter(Boolean).join(" · ")
    : "New talk · tell Ennam about it below";
  const canGo = (id: Step): boolean => id === "prepare" || ((id === "draft" || id === "flow" || id === "rehearse") && Boolean(latest_flow)) || (id === "report" && hasRun);
  const current = STEPS.findIndex((s) => s.id === step);
  const files = detail.assets.length + (detail.materials?.length ?? 0);
  // Files remembers the step it was opened from; pressing it again goes back there.
  const location = useLocation();
  const toggleFiles = () => (step === "slides"
    ? navigate(`/talk/${session.id}/${backStep((location.state as { from?: unknown } | null)?.from, Boolean(latest_flow))}`)
    : navigate(`/talk/${session.id}/slides`, { state: { from: step } }));

  return (
    <header className={`thead${step === "rehearse" ? " compact" : ""}`}>
      <div className="th-top">
        <div>
          <p className="crumb"><Link to="/">Talks</Link><span>/</span><span>{sample ? "Sample talk" : "Your talk"}</span></p>
          {editing ? (
            <form className="talk-rename" style={{ margin: "6px 0 4px" }} onSubmit={(e) => { e.preventDefault(); if (title.trim()) void onRename(title.trim()).then(() => setEditing(false)); }}>
              <input className="input" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Talk title" />
              <button type="submit" className="btn primary">Save</button>
              <button type="button" className="btn ghost" onClick={() => { setTitle(session.title); setEditing(false); }}>Cancel</button>
            </form>
          ) : <h1>{session.title}</h1>}
          <p className="th-meta">{meta}</p>
        </div>
        <div className="th-actions">
          <button type="button" className={`qa-pill${step === "slides" ? " on" : ""}`} data-tour-target="slides-tab" aria-pressed={step === "slides"} onClick={toggleFiles}><Icon name="file" size="sm" /> Files{files > 0 && <span className="count" aria-label={`${files} files`}>{files}</span>}</button>
          {sample
            ? <button type="button" className="qa-pill" onClick={onDuplicate}><Icon name="copy" size="sm" /> Duplicate to edit</button>
            : !editing && <button type="button" className="qa-pill" onClick={() => setEditing(true)}><Icon name="pencil" size="sm" /> Rename</button>}
          {latest_flow && <button type="button" className="qa-pill" onClick={() => setExporting(true)}><Icon name="download" size="sm" /> Export</button>}
        </div>
      </div>
      <nav className="steps" aria-label="Steps">
        {STEPS.map((s, i) => {
          const ok = canGo(s.id);
          const on = step === s.id;
          const done = ok && !on && (current < 0 || i < current);
          return (
            <button type="button" key={s.id} className={`step${on ? " on" : ""}${done ? " done" : ""}`} disabled={!ok}
              aria-current={on ? "step" : undefined} data-tour-target={s.id === "draft" ? "draft-step" : s.id === "rehearse" ? "rehearse-tab" : undefined}
              onClick={() => navigate(`/talk/${session.id}/${s.id}`)}>
              <span className="sd" />{s.label}
            </button>
          );
        })}
      </nav>
      {exporting && (
        <Sheet title="Export the talk" onClose={() => setExporting(false)}>
          <div className="opts">
            {([["md", "Markdown"], ["txt", "Text"], ["json", "JSON"], ["print", "Print a cue card"]] as const).map(([format, label]) => (
              <button type="button" className="opt" key={format} onClick={() => { setExporting(false); onExport(format); }}><Icon name={format === "print" ? "file" : "download"} size="sm" /> {label}</button>
            ))}
          </div>
        </Sheet>
      )}
    </header>
  );
}
