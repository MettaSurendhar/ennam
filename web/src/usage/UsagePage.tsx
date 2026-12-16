import { useState } from "react";
import { api } from "../api/client";
import type { UsageLog } from "../api/types";
import { Icon } from "../ui/Icon";
import { duration, plural, toCsv, when } from "./words";

const SHOWN = 200;

/** Saves the log as a spreadsheet file, to show or send. */
function download(log: UsageLog): void {
  const url = URL.createObjectURL(new Blob([toCsv(log.visits)], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `ennam-usage-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000); // once the browser has surely read it
}

// The developer's page (#/usage, linked from nowhere): the usage log, behind the server's USAGE_KEY. The key stays
// in this page's memory only.
export function UsagePage(): React.ReactElement {
  const [key, setKey] = useState("");
  const [log, setLog] = useState<UsageLog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>): Promise<void> => {
    setBusy(true);
    setError(null);
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : "The usage log couldn't be opened."); }
    setBusy(false);
  };
  const open = (): Promise<void> => run(async () => setLog(await api.getUsageLog(key.trim())));
  const leaveOut = (): Promise<void> => run(async () => { await api.leaveThisBrowserOut(key.trim()); setLog(await api.getUsageLog(key.trim())); });
  const problem = error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error}</span></div>;

  if (!log) {
    return (
      <form className="block script-page" aria-labelledby="usage-h" onSubmit={(e) => { e.preventDefault(); if (key.trim()) void open(); }}>
        <h1 id="usage-h">Usage log</h1>
        <label className="script-field"><span>Usage key</span>
          <input className="input" type="password" autoComplete="off" autoFocus value={key} onChange={(e) => setKey(e.target.value)} />
        </label>
        {problem}
        <div className="row"><button type="submit" className="btn primary" disabled={!key.trim() || busy}>Open the log</button></div>
      </form>
    );
  }
  const s = log.summary;
  const facts: [string, string][] = [
    ["People who used it", String(s.people)], ["Came back another day", String(s.came_back)], ["Opened the page", String(s.visitors)], ["Visits", String(s.visits)],
    ["Rehearsals", String(s.rehearsals)], ["Time rehearsed", duration(s.practised_secs)], ["Time in Ennam", duration(s.active_secs)],
    ["AI drafts", String(s.drafts)], ["AI changes", String(s.changes)], ["Scripts pasted", String(s.scripts)],
  ];
  return (
    <section className="block usage-page" aria-labelledby="usage-h">
      <div className="spread">
        <div>
          <h1 id="usage-h">Usage log</h1>
          <p className="muted">{s.since ? `Since ${when(s.since)}.` : "Nobody yet."} A person here is a browser: the same person on a phone and a laptop counts twice. Home shows its numbers from {plural(log.home_shows_from, "person", "people")}.</p>
        </div>
        <div className="row">
          <button type="button" className="btn" disabled={busy} onClick={() => void open()}><Icon name="rotate" size="sm" /> Refresh</button>
          <button type="button" className="btn primary" disabled={!log.visits.length} onClick={() => download(log)}><Icon name="download" size="sm" /> Download (CSV)</button>
        </div>
      </div>
      {problem}
      {log.this_browser_counts
        ? <div className="alert info"><Icon name="info" size="sm" /><span>This browser is being counted. If it's yours, leave it out: its visits so far go too.</span><button type="button" className="btn sm" style={{ marginLeft: "auto", flex: "none" }} disabled={busy} onClick={() => void leaveOut()}>Don't count this browser</button></div>
        : <p className="faint"><Icon name="check" size="sm" /> This browser isn't counted.</p>}
      <dl className="usage-facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      <div className="usage-scroll" role="region" aria-label="Visits" tabIndex={0}>
        <table>
          <thead><tr>{["User", "When", "Time in Ennam", "Where (timezone)", "Device", "Drafts", "Changes", "Scripts", "Rehearsals", "Rehearsed"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>
            {log.visits.slice(0, SHOWN).map((v, i) => (
              <tr key={i}><td>User {v.user}</td><td>{when(v.started_at)}</td><td>{duration(v.active_secs)}</td><td>{v.timezone?.replace(/_/g, " ") ?? "Unknown"}</td><td>{v.device ?? "Unknown"}</td>
                <td>{v.drafts}</td><td>{v.changes}</td><td>{v.scripts}</td><td>{v.rehearsals}</td><td>{duration(v.practised_secs)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      {log.visits.length > SHOWN && <p className="faint">The newest {SHOWN} visits. The download has the rest.</p>}
    </section>
  );
}
