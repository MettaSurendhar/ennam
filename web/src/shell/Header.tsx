import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { LegendSheet } from "../flow/Legend";
import type { ThemeChoice } from "../theme";
import { Icon } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";
import { DeviceLinkSheet } from "./DeviceLink";

const NEXT_THEME: Record<ThemeChoice, ThemeChoice> = { system: "light", light: "dark", dark: "system" };
const THEME_ICON = { system: "moon", light: "sun", dark: "moon" } as const;

// The mock's header: brand, the talk's name, a "Sample" pill on samples, theme, and a menu on mobile.
export function Header({ talkTitle, isSample, themeChoice, setTheme, onNewTalk }: {
  talkTitle: string | null;
  isSample: boolean;
  themeChoice: ThemeChoice;
  setTheme: (choice: ThemeChoice) => void;
  onNewTalk: () => void;
}): React.ReactElement {
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [legend, setLegend] = useState(false);
  const [devices, setDevices] = useState(false);
  const cycleTheme = () => setTheme(NEXT_THEME[themeChoice]);
  return (
    <header className="hdr">
      <Link className="brand" to="/" aria-label="Ennam, all talks"><span className="brand-logo-name" role="img" aria-label="Ennam (எண்ணம்)" style={{ display: "contents" }}><BrandMark /><span className="wordmark">ennam</span></span></Link>
      {talkTitle && <div className="hdr-crumb"><span>/</span><b>{talkTitle}</b></div>}
      <span className="hdr-sp" />
      {isSample && <span className="proto" title="A sample talk: read only"><i />Sample<span className="only-d">&nbsp;· read only</span></span>}
      <button type="button" className="icon-btn only-d" aria-label="Use on another device" title="Use on another device" onClick={() => setDevices(true)}><Icon name="link" /></button>
      <button type="button" className="icon-btn only-d" aria-label="New talk" title="New talk" onClick={onNewTalk}><Icon name="plus" /></button>
      <button type="button" className="icon-btn only-d" aria-label={`Theme: ${themeChoice}. Change theme`} title={`Theme: ${themeChoice}`} onClick={cycleTheme}><Icon name={THEME_ICON[themeChoice]} /></button>
      <button type="button" className="icon-btn only-m" aria-label="Menu" onClick={() => setMenu(true)}><Icon name="menu" /></button>
      {menu && (
        <Sheet title="Menu" onClose={() => setMenu(false)}>
          <div className="menu-list">
            <button type="button" onClick={() => { setMenu(false); navigate("/"); }}><Icon name="home" /> All talks</button>
            <button type="button" onClick={() => { setMenu(false); onNewTalk(); }}><Icon name="plus" /> New talk</button>
            <button type="button" onClick={cycleTheme}><Icon name={THEME_ICON[themeChoice]} /> Theme: {themeChoice}</button>
            <button type="button" onClick={() => { setMenu(false); setDevices(true); }}><Icon name="link" /> Use on another device</button>
            <button type="button" onClick={() => { setMenu(false); setLegend(true); }}><Icon name="info" /> What the marks mean</button>
          </div>
        </Sheet>
      )}
      {legend && <LegendSheet onClose={() => setLegend(false)} />}
      {devices && <DeviceLinkSheet onClose={() => setDevices(false)} />}
    </header>
  );
}
