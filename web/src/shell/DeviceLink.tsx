import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { clientId } from "../api/client";
import { deviceLink, isTalkKey, previousTalkKey, switchTalkKey } from "../lib/deviceLink";
import { Icon } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";
import { fromOldAddress } from "./oldAddress";

/** Every request now carries the new key: start the app over on Home with its talks. */
function switchTo(key: string): void {
  switchTalkKey(key);
  window.location.replace(`${window.location.pathname}#/`);
  window.location.reload();
}

/** "Use on another device": the link to this browser's talks, to copy. */
export function DeviceLinkSheet({ onClose }: { onClose: () => void }): React.ReactElement {
  const link = deviceLink(`${window.location.origin}${window.location.pathname}`, clientId());
  const [copied, setCopied] = useState(false);
  const previous = previousTalkKey();
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Sheet title="Use on another device" onClose={onClose}>
      <p>Open this link on your phone or another computer to see the same talks there. Changes on either device show on both.</p>
      <input className="input" readOnly value={link} aria-label="Link to your talks" onFocus={(e) => e.currentTarget.select()} />
      <div className="row">
        <button type="button" className="btn primary" onClick={() => void copy()}><Icon name={copied ? "check" : "copy"} size="sm" /> {copied ? "Copied" : "Copy link"}</button>
      </div>
      <p className="note"><Icon name="info" size="sm" /><span>Anyone with this link can open your talks. Send it only to yourself.</span></p>
      {previous && (
        <div className="row"><button type="button" className="btn ghost" onClick={() => switchTo(previous)}><Icon name="undo" size="sm" /> Back to this browser's own talks</button></div>
      )}
    </Sheet>
  );
}

/** The link's page on the other device: asks before this browser uses the other device's talks. */
export function DeviceLinkPage(): React.ReactElement {
  const { key } = useParams();
  const navigate = useNavigate();
  if (!isTalkKey(key)) return <Navigate to="/" replace />;
  const same = key === clientId();
  const moved = fromOldAddress();

  return (
    <section className="block" style={{ maxWidth: 560, margin: "40px auto", display: "grid", gap: 14 }}>
      <h2>{moved ? "Your talks from Ennam's old address" : "Your talks from another device"}</h2>
      {same ? (
        <>
          <p>This browser already shows those talks.</p>
          <div className="row"><button type="button" className="btn primary" onClick={() => navigate("/")}>See the talks</button></div>
        </>
      ) : (
        <>
          <p>{moved ? "Show the talks you made at the old address here?" : "Show the talks from your other device here?"} The talks made in this browser so far step aside; "Use on another device" can bring them back.</p>
          <div className="row">
            <button type="button" className="btn primary" onClick={() => switchTo(key)}><Icon name="check" size="sm" /> Yes, use them here</button>
            <button type="button" className="btn ghost" onClick={() => navigate("/")}>Not now</button>
          </div>
        </>
      )}
    </section>
  );
}
