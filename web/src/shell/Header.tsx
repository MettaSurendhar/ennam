import { useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { recorderNote } from "../prepare/briefLanguage";
import { LanguagePick } from "../prepare/LanguagePick";
import { useRecorder } from "../store/useRecorder";
import { LegendSheet } from "../flow/Legend";
import type { ThemeChoice } from "../theme";
import { Icon } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";
import { DeviceLinkSheet } from "./DeviceLink";

const LOOKS: { choice: ThemeChoice; label: string; icon: "sun" | "moon" | "monitor" }[] = [
  { choice: "light", label: "Light", icon: "sun" },
  { choice: "dark", label: "Dark", icon: "moon" },
  { choice: "system", label: "System", icon: "monitor" },
];

// The header: the logo (all talks), the talk's name, the steps thread (TalkHead puts it in
// #hdr-steps), a "Sample" pill on samples, and More: the look, New talk, devices and the marks.
export function Header({ talkTitle, isSample, themeChoice, setTheme, onNewTalk, onTour, onRename }: {
  talkTitle: string | null;
  isSample: boolean;
  /** Renames the talk in place, from the pencil on its title; none on samples. */
  onRename?: (title: string) => Promise<void>;
  themeChoice: ThemeChoice;
  setTheme: (choice: ThemeChoice) => void;
  onNewTalk: () => void;
  /** The guided demo tour (it moved here from Home). */
  onTour: () => void;
}): React.ReactElement {
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [legend, setLegend] = useState(false);
  const [devices, setDevices] = useState(false);
  const language = useRecorder((r) => r.language);
  const setLanguage = useRecorder((r) => r.setLanguage);
  const groq = useRecorder((r) => r.groqAvailable);
  const [renaming, setRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const then = (open: () => void) => () => { setMenu(false); open(); };
  const startRename = () => { setDraftTitle(talkTitle ?? ""); setRenaming(true); };
  const saveTitle = (event: React.FormEvent) => {
    event.preventDefault();
    const next = draftTitle.trim();
    if (next && onRename) void onRename(next).then(() => setRenaming(false));
  };
  return (
    <header className={`hdr${talkTitle ? " in-talk" : ""}`}>
      <Link className="brand" to="/" aria-label="Ennam, all talks"><span className="brand-logo-name" role="img" aria-label="Ennam (எண்ணம்)" style={{ display: "contents" }}><BrandMark /><span className="wordmark">ennam</span></span></Link>
      {talkTitle && (
        <div className="hdr-crumb">
          <span aria-hidden="true">/</span>
          {renaming && onRename ? (
            <form className="hdr-rename" onSubmit={saveTitle}>
              <input className="input" autoFocus maxLength={120} value={draftTitle} aria-label="Talk title"
                onChange={(e) => setDraftTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setRenaming(false); }} />
              <button type="submit" className="btn sm primary" disabled={!draftTitle.trim()}>Save</button>
              <button type="button" className="icon-btn" aria-label="Cancel renaming" onClick={() => setRenaming(false)}><Icon name="x" /></button>
            </form>
          ) : (
            <>
              <h1>{talkTitle}</h1>
              {onRename && <button type="button" className="icon-btn rename-btn" aria-label="Rename" title="Rename the talk" onClick={startRename}><Icon name="pencil" size="sm" /></button>}
            </>
          )}
        </div>
      )}
      <span className="hdr-sp" />
      <div className="hdr-steps" id="hdr-steps" />
      <span className="hdr-sp" />
      {isSample && <span className="proto" title="A sample talk: read only"><i />Sample<span className="only-d">&nbsp;· read only</span></span>}
      <button type="button" className="icon-btn" aria-label="More" title="More: look, new talk, devices, marks" aria-haspopup="dialog" onClick={() => setMenu(true)}><Icon name="more" /></button>
      {/* The header's backdrop blur would trap a fixed sheet inside it, so sheets open on the body. */}
      {menu && createPortal(
        <Sheet title="More" onClose={() => setMenu(false)}>
          <div className="look">
            <span className="eyebrow" id="look-label">Look</span>
            <div className="seg" role="group" aria-labelledby="look-label">
              {LOOKS.map((l) => (
                <button type="button" key={l.choice} className={themeChoice === l.choice ? "on" : ""} aria-pressed={themeChoice === l.choice} onClick={() => setTheme(l.choice)}>
                  <Icon name={l.icon} size="sm" /> {l.label}
                </button>
              ))}
            </div>
          </div>
          <div className="look">
            <span className="eyebrow">Speaking language</span>
            <LanguagePick language={language} onChange={setLanguage} />
            <p className="faint" style={{ fontSize: 13 }}>{recorderNote(groq, language)}</p>
          </div>
          <div className="menu-list">
            <button type="button" onClick={then(() => navigate("/"))}><Icon name="home" /> All talks</button>
            <button type="button" onClick={then(onNewTalk)}><Icon name="plus" /> New talk</button>
            <button type="button" onClick={then(onTour)}><Icon name="book" /> Take a quick tour</button>
            <button type="button" onClick={then(() => setDevices(true))}><Icon name="link" /> Use on another device</button>
            <button type="button" onClick={then(() => setLegend(true))}><Icon name="info" /> What the marks mean</button>
          </div>
        </Sheet>,
        document.body,
      )}
      {legend && createPortal(<LegendSheet onClose={() => setLegend(false)} />, document.body)}
      {devices && createPortal(<DeviceLinkSheet onClose={() => setDevices(false)} />, document.body)}
    </header>
  );
}
