import { useState } from "react";
import { Copy, Download, Image, Pencil } from "lucide-react";
import type { Session } from "../api/types";
import { formatMinutes } from "./format";
import { Stepper } from "./Stepper";
import type { Tab } from "./tabs";

type ExportFormat = "md" | "txt" | "json";

export function TalkHeader({
  session,
  parts,
  tab,
  setTab,
  onRename,
  onDuplicate,
  onExport,
}: {
  session: Session;
  parts: number | null;
  tab: Tab;
  setTab: (tab: Tab) => void;
  onRename: (title: string) => Promise<void>;
  onDuplicate: () => void;
  onExport: (format: ExportFormat | "print") => void;
}): React.ReactElement {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(session.title);
  const [exportOpen, setExportOpen] = useState(false);
  const isSample = session.is_demo === 1;
  const details = [formatMinutes(session.target_seconds) && `${formatMinutes(session.target_seconds)} talk`, parts ? `${parts} parts` : "No draft yet", isSample ? "Sample, read only" : ""].filter(Boolean);

  return (
    <header className="talk-header">
      <p className="crumbs"><span>Talks</span> <span aria-hidden="true">/</span> <span>{isSample ? "Sample talk" : "Your talk"}</span></p>
      <div className="talk-title-row">
        {editing ? (
          <form
            className="talk-rename"
            onSubmit={(event) => {
              event.preventDefault();
              if (title.trim()) void onRename(title.trim()).then(() => setEditing(false));
            }}
          >
            <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Talk title" />
            <button className="primary" type="submit">Save</button>
            <button type="button" onClick={() => { setTitle(session.title); setEditing(false); }}>Cancel</button>
          </form>
        ) : (
          <h1 className="session-title">{session.title}</h1>
        )}
        <div className="talk-actions">
          <button
            type="button"
            className={tab === "Slides" ? "active" : ""}
            aria-pressed={tab === "Slides"}
            data-tour-target="slides-tab"
            onClick={() => setTab("Slides")}
          >
            <Image size={16} /> <span>Slides</span>
          </button>
          {isSample ? (
            <button type="button" onClick={onDuplicate}><Copy size={16} /> <span>Duplicate to edit</span></button>
          ) : (
            !editing && <button type="button" onClick={() => setEditing(true)}><Pencil size={16} /> <span>Rename</span></button>
          )}
          {parts !== null && (
            <div className="export-controls">
              <button type="button" aria-expanded={exportOpen} onClick={() => setExportOpen((open) => !open)}><Download size={16} /> <span>Export</span></button>
              {exportOpen && (
                <div className="export-menu" role="menu">
                  {([["md", "Markdown"], ["txt", "Text"], ["json", "JSON"], ["print", "Print cue card"]] as const).map(([format, label]) => (
                    <button key={format} type="button" role="menuitem" onClick={() => { setExportOpen(false); onExport(format); }}>{label}</button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="talk-details">{details.join(" · ")}</p>
      <Stepper tab={tab} setTab={setTab} hasTalk={parts !== null} />
    </header>
  );
}
