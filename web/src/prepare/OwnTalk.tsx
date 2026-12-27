import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { useSessions } from "../store/useSessions";
import { Icon } from "../ui/Icon";
import {
  addPart, fromSplit, isMiddle, MAX_PARTS, MIN_PARTS, movePart, nameOf, removePart, setName, setText, settleName, startParts, talkNote, toSend,
  type DraftPart,
} from "./ownParts";
import { usePartMic } from "./usePartMic";

export type OwnGoal = "rehearse" | "listen";

// "Your talk" (the developer's request, 28 Dec): a talk you already have, built part by part, then rehearsed or
// heard. Each part has a name you can change, and you type or say its words. No AI writes or changes a word.
export function OwnTalk(): React.ReactElement {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const goal: OwnGoal = query.get("then") === "listen" ? "listen" : "rehearse";
  const createFromParts = useSessions((s) => s.createFromParts);
  const [title, setTitle] = useState("");
  const [parts, setParts] = useState<DraftPart[]>(startParts);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState<OwnGoal | "split" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mic = usePartMic((i, text) => setParts((now) => setText(now, i, text)));
  const note = talkNote(parts);

  /** Adding, moving or taking out a part stops the mic first, so its words can't land in the wrong part. */
  const reshape = (next: DraftPart[]): void => {
    if (mic.listening !== null) mic.toggle(mic.listening, "");
    setParts(next);
  };

  const split = async (): Promise<void> => {
    setBusy("split");
    setError(null);
    try {
      reshape(fromSplit((await api.splitScript(pasted)).parts));
      setPasting(false);
      setPasted("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ennam couldn't split that script. Try again.");
    }
    setBusy(null);
  };

  const finish = async (then: OwnGoal): Promise<void> => {
    if (!note.ok || busy) return;
    if (mic.listening !== null) mic.toggle(mic.listening, "");
    setBusy(then);
    setError(null);
    try {
      const session = await createFromParts(toSend(parts), title.trim());
      navigate(then === "listen" ? `/talk/${session.id}/flow?hear=1` : `/talk/${session.id}/rehearse`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ennam couldn't open that talk. Try again.");
      setBusy(null);
    }
  };

  const rehearseBtn = (
    <button key="rehearse" type="button" className={`btn lg ${goal === "rehearse" ? "voice" : ""}`} disabled={!note.ok || busy !== null} onClick={() => void finish("rehearse")}>
      {busy === "rehearse" ? <><span className="spin" /> Getting it ready…</> : <><Icon name="mic" size="sm" /> Rehearse it</>}
    </button>
  );
  const listenBtn = (
    <button key="listen" type="button" className={`btn lg ${goal === "listen" ? "primary" : ""}`} disabled={!note.ok || busy !== null} onClick={() => void finish("listen")}>
      {busy === "listen" ? <><span className="spin" /> Getting it ready…</> : <><Icon name="volume" size="sm" /> Listen to it</>}
    </button>
  );

  return (
    <section className="block own-talk" aria-labelledby="own-h">
      <div>
        <h1 id="own-h">Your talk</h1>
        <p className="muted">Type or say each part in English, and name the parts as you like. Ennam keeps your words, adds marks for stress and pauses, then {goal === "listen" ? "reads it aloud to you" : "listens while you rehearse"}. No AI, and no daily limit.</p>
      </div>
      <label className="script-field"><span>Title <span className="faint">(optional)</span></span>
        <input className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Project review" />
      </label>

      {pasting ? (
        <div className="own-paste">
          <label className="script-field"><span>Your whole script</span>
            <textarea autoFocus rows={8} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={"Paste it here. Leave an empty line between parts."} />
          </label>
          <p className="faint">This replaces the parts below.</p>
          <div className="row">
            <button type="button" className="btn primary" disabled={!pasted.trim() || busy !== null} onClick={() => void split()}>
              {busy === "split" ? <><span className="spin" /> Splitting…</> : "Split into parts"}
            </button>
            <button type="button" className="btn ghost" onClick={() => setPasting(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="row"><button type="button" className="btn sm ghost" onClick={() => setPasting(true)}><Icon name="file" size="sm" /> Paste a whole script</button></div>
      )}

      <ol className="own-parts">
        {parts.map((part, i) => {
          const name = nameOf(parts, i);
          const middle = isMiddle(parts, i);
          const on = mic.listening === i;
          return (
            <li key={part.key} className={`own-part${on ? " on" : ""}`} aria-label={name}>
              <div className="own-head">
                <span className="pn" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <input className="input own-name" value={part.title ?? name} maxLength={80} aria-label={`Name of part ${i + 1}`}
                  onChange={(e) => { const v = e.target.value; setParts((now) => setName(now, i, v)); }} onBlur={() => setParts((now) => settleName(now, i))} />
                {middle && (
                  <span className="own-tools">
                    <button type="button" className="icon-btn" aria-label={`Move ${name} up`} disabled={!isMiddle(parts, i - 1)} onClick={() => reshape(movePart(parts, i, -1))}><Icon name="up" size="sm" /></button>
                    <button type="button" className="icon-btn" aria-label={`Move ${name} down`} disabled={!isMiddle(parts, i + 1)} onClick={() => reshape(movePart(parts, i, 1))}><Icon name="down" size="sm" /></button>
                    <button type="button" className="icon-btn" aria-label={`Remove ${name}`} disabled={parts.length <= MIN_PARTS} onClick={() => reshape(removePart(parts, i))}><Icon name="trash" size="sm" /></button>
                  </span>
                )}
              </div>
              <div className="own-body">
                <textarea rows={3} value={part.text} aria-label={`Words of ${name}`} placeholder={i === 0 ? "How you start: a question, a story, a fact." : i === parts.length - 1 ? "How you end: what to remember, what to do." : "One point, in your words."}
                  onChange={(e) => { const v = e.target.value; setParts((now) => setText(now, i, v)); }} />
                {mic.supported && (
                  <button type="button" className={`btn sm own-mic${on ? " voice" : ""}`} aria-pressed={on} aria-label={on ? `Stop saying ${name}` : `Say ${name}`} onClick={() => mic.toggle(i, part.text)}>
                    <Icon name={on ? "stop" : "mic"} size="sm" /> {on ? "Stop" : "Say it"}
                  </button>
                )}
              </div>
              {on && <p className="faint own-hint" role="status">Listening, in English. Press Stop when you're done.</p>}
            </li>
          );
        })}
      </ol>
      <div className="row">
        <button type="button" className="btn ghost" disabled={parts.length >= MAX_PARTS} onClick={() => reshape(addPart(parts))}><Icon name="plus" size="sm" /> Add a part</button>
        <span className="faint">{parts.length >= MAX_PARTS ? `${MAX_PARTS} parts at most.` : "It goes before the closing."}</span>
      </div>

      <p className={note.ok || note.words === 0 ? "faint" : "script-off"} aria-live="polite">{note.text}</p>
      {error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error}</span></div>}
      <div className="row own-go">
        {goal === "listen" ? [listenBtn, rehearseBtn] : [rehearseBtn, listenBtn]}
        <button type="button" className="btn ghost" onClick={() => navigate("/")}>Cancel</button>
      </div>
    </section>
  );
}
