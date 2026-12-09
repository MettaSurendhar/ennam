import { Monitor, Moon, Plus, Sun } from "lucide-react";
import { BrandLogo } from "../components/BrandMark";
import type { ThemeChoice } from "../theme";

const NEXT_THEME: Record<ThemeChoice, ThemeChoice> = { system: "light", light: "dark", dark: "system" };

export function TopBar({
  talkTitle,
  isSample,
  themeChoice,
  setTheme,
  onHome,
  onNewTalk,
}: {
  talkTitle: string | null;
  isSample: boolean;
  themeChoice: ThemeChoice;
  setTheme: (choice: ThemeChoice) => void;
  onHome: () => void;
  onNewTalk: () => void;
}): React.ReactElement {
  return (
    <header className="topbar">
      <button className="topbar-home" type="button" aria-label="Ennam: all talks" onClick={onHome}>
        <BrandLogo />
      </button>
      {talkTitle && <span className="topbar-crumb"><span aria-hidden="true">/</span> {talkTitle}</span>}
      <div className="topbar-end">
        {isSample && <span className="sample-pill"><i aria-hidden="true" /> Sample · read only</span>}
        <button className="ghost topbar-new" type="button" onClick={onNewTalk}><Plus size={18} /> <span>New talk</span></button>
        <button
          className="ghost icon-only"
          type="button"
          title={`Theme: ${themeChoice}. Activate to change theme`}
          aria-label={`Theme: ${themeChoice}. Change theme`}
          onClick={() => setTheme(NEXT_THEME[themeChoice])}
        >
          {themeChoice === "system" ? <Monitor size={18} /> : themeChoice === "light" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </header>
  );
}
