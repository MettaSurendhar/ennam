import { useEffect, useRef, useState } from "react";
import { api, ApiClientError } from "../api/client";
import type { Segment } from "../api/types";
import { useSessions } from "../store/useSessions";
import { Icon } from "../ui/Icon";

// A hand edit of one part (K6, DESIGN.md §9): the part's text, marks included, in a textarea. Save makes a
// version tagged "Edited by you"; the marks stay only if the speaker keeps them.
export function EditPart({ talkId, segment, index, onDone }: { talkId: string; segment: Segment; index: number; onDone: () => void }): React.ReactElement {
  const [text, setText] = useState(segment.text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { box.current?.focus(); }, []);

  const save = async (): Promise<void> => {
    if (!text.trim() || saving) return;
    if (text.trim() === segment.text) { onDone(); return; }
    setSaving(true);
    setError(null);
    try {
      await api.editPart(talkId, segment.id, text.trim());
      await useSessions.getState().openSession(talkId);
      useSessions.setState({ status: `Saved your words in part ${index + 1}.` });
      onDone();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Ennam couldn't save that. Try again.");
      setSaving(false);
    }
  };

  return (
    <form className="editbox" onSubmit={(e) => { e.preventDefault(); void save(); }}
      onKeyDown={(e) => { if (e.key === "Escape") onDone(); }}>
      <textarea ref={box} className="input" rows={4} aria-label={`Your words for part ${index + 1}`} value={text} onChange={(e) => setText(e.target.value)} />
      <p className="faint" style={{ fontSize: 13, margin: 0 }}>Marks: *stress*, ~slow~, / short pause, // long pause. Keep them or remove them.</p>
      {error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error}</span></div>}
      <div className="row">
        <button type="submit" className="btn sm primary" disabled={!text.trim() || saving}><Icon name="check" size="sm" /> {saving ? "Saving…" : "Save"}</button>
        <button type="button" className="btn sm ghost" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
