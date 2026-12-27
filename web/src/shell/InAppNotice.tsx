import { useEffect, useState } from "react";
import { clientId } from "../api/client";
import { deviceLink } from "../lib/deviceLink";
import { Icon } from "../ui/Icon";
import { toast } from "../ui/toasts";
import { browserNote, thisBrowsersApp } from "./inApp";

const DISMISSED = "ennam-in-app-dismissed";
const POPUP_MS = 5000;
export const POPUP_TEXT = "To speak and rehearse, open Ennam in Chrome or Safari: tap ⋯ and choose “Open in browser”.";

/**
 * Inside an app's own browser: how to open Ennam in a real one. The link carries this browser's talks when it
 * has some, since a new browser starts with none.
 */
export function InAppNotice({ hasOwnTalks }: { hasOwnTalks: boolean }): React.ReactElement | null {
  const [app] = useState(thisBrowsersApp);
  const [hidden, setHidden] = useState(() => sessionStorage.getItem(DISMISSED) === "1");
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const base = `${window.location.origin}${window.location.pathname}`;
  const link = hasOwnTalks ? deviceLink(base, clientId()) : base;
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  };
  // The note alone was easy to miss: a popup says it first, for 5 seconds, once a visit.
  useEffect(() => {
    if (app && !hidden) toast(POPUP_TEXT, { label: "Copy link", run: () => void copy() }, POPUP_MS);
  }, []);
  if (!app || hidden) return null;
  const dismiss = (): void => {
    sessionStorage.setItem(DISMISSED, "1");
    setHidden(true);
  };
  return (
    <div className="alert info in-app" role="note" aria-label="Open Ennam in your browser">
      <Icon name="info" size="sm" />
      <span>
        <strong>To speak and rehearse, open Ennam in Chrome or Safari.</strong> {browserNote(app)} Tap ⋯ and
        choose “Open in browser”, or copy the link.{hasOwnTalks ? " Your talks come with it." : ""}
      </span>
      <div className="row">
        <button type="button" className="btn primary" onClick={() => void copy()}><Icon name={copied === "yes" ? "check" : "copy"} size="sm" /> {copied === "yes" ? "Copied" : "Copy link"}</button>
        <button type="button" className="btn ghost" onClick={dismiss}>Not now</button>
      </div>
      {copied === "no" && <input className="input" readOnly value={link} aria-label="Ennam's link, to copy" autoFocus onFocus={(e) => e.currentTarget.select()} />}
    </div>
  );
}
