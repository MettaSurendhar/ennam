import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSessions } from "../store/useSessions";
import { Icon } from "../ui/Icon";
import { scriptNote } from "./scriptText";

// "Paste my script": your own English script, straight to rehearsal. No AI writes or changes a word of it.
export function ScriptPage(): React.ReactElement {
  const navigate = useNavigate();
  const createFromScript = useSessions((s) => s.createFromScript);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const note = scriptNote(text);

  const submit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!note.ok || busy) return;
    setBusy(true);
    setError(null);
    try {
      const session = await createFromScript(text.trim(), title.trim());
      navigate(`/talk/${session.id}/rehearse`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ennam couldn't open that script. Try again.");
      setBusy(false);
    }
  };

  return (
    <form className="block script-page" aria-labelledby="script-h" onSubmit={(e) => void submit(e)}>
      <div>
        <h1 id="script-h">Paste my script</h1>
        <p className="muted">Already have your talk in English? Ennam keeps every word, adds marks for stress and pauses, and listens while you rehearse. No AI writes anything, and there's no daily limit.</p>
      </div>
      <label className="script-field"><span>Title <span className="faint">(optional)</span></span>
        <input className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Project review" />
      </label>
      <label className="script-field"><span>Your script, in English</span>
        <textarea autoFocus rows={12} value={text} aria-describedby="script-note" onChange={(e) => setText(e.target.value)}
          placeholder={"Good morning, everyone.\n\nLeave an empty line between parts, and Ennam keeps them as your parts."} />
      </label>
      <p id="script-note" className={note.ok || note.words === 0 ? "faint" : "script-off"} aria-live="polite">{note.text}</p>
      {error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error}</span></div>}
      <div className="row">
        <button type="submit" className="btn primary lg" disabled={!note.ok || busy}>{busy ? <><span className="spin" /> Getting it ready…</> : <><Icon name="target" size="sm" /> Rehearse it</>}</button>
        <button type="button" className="btn ghost" onClick={() => navigate("/")}>Cancel</button>
      </div>
    </form>
  );
}
