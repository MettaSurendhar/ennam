import { forwardRef, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import type { Flow } from "../api/types";
import { Icon } from "../ui/Icon";
import { useRecorder } from "../store/useRecorder";
import { removeFix, ready, setText, type Fix, type Fixes } from "./fixes";
import { VoiceInput } from "./VoiceInput";

export type Receipt = { title: string; said: string[]; summaries: string[]; undoTo: number | null };
/** Ennam's question back about a fix (AI.md §7.5): the fix stays in the input for the answer. */
export type Asked = { question: string; fix: Fix };

const TRIES = ["Make the opening a question", "Shorter, by 20 seconds", "Simpler words"];
export const RECEIPT_MS = 6000;

/** When Ennam asks back: the question, and answer by voice or by typing (DESIGN.md §9). */
function AskCard({ asked, onType, onDone }: { asked: Asked; onType: () => void; onDone: () => void }): React.ReactElement {
  const { id: talkId = "" } = useParams();
  const start = useRecorder((r) => r.start);
  const supported = useRecorder((r) => r.supported);
  return (
    <div className="ask" role="alert">
      <p className="q"><span className="who ennam" style={{ marginRight: 8 }}><i />Ennam asks</span>{asked.question}</p>
      <p className="said">About <q>{asked.fix.text.trim()}</q>. Add your answer to the change, then Apply.</p>
      <div className="row">
        {supported && <button type="button" className="btn sm primary" onClick={() => void start({ kind: "fix", talkId })}><Icon name="mic" size="sm" /> Answer by voice</button>}
        <button type="button" className="btn sm" onClick={onType}><Icon name="pencil" size="sm" /> Type answer</button>
        <button type="button" className="icon-btn" aria-label="Dismiss the question" style={{ width: 34, height: 34 }} onClick={onDone}><Icon name="x" size="sm" /></button>
      </div>
    </div>
  );
}

/** The change notice: it goes by itself after a few seconds, unless the pointer or focus is on it. */
function ReceiptCard({ receipt, onUndo, onDismiss }: { receipt: Receipt; onUndo: () => void; onDismiss: () => void }): React.ReactElement {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const timer = window.setTimeout(onDismiss, RECEIPT_MS);
    return () => window.clearTimeout(timer);
  }, [held, receipt]);
  return (
    <div className="receipt" role="status" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false); }}>
      <span className="rc-ic"><Icon name="check" size="sm" /></span>
      <div className="rc-body">
        <p className="rc-t">{receipt.title}</p>
        {receipt.summaries.map((summary, i) => <p className="rc-said" key={`${i}-${summary}`}>{summary}</p>)}
        {receipt.said.map((said) => <p className="rc-said" key={said}>You said <q>{said}</q></p>)}
      </div>
      <div className="rc-act">
        {receipt.undoTo !== null && <button type="button" className="btn sm ghost" onClick={onUndo}><Icon name="undo" size="sm" /><span className="only-d">Undo</span></button>}
        <button type="button" className="icon-btn" aria-label="Dismiss" style={{ width: 34, height: 34 }} onClick={onDismiss}><Icon name="x" size="sm" /></button>
      </div>
    </div>
  );
}

// The fix dock (K6, DESIGN.md §9), shaped like Prepare's: closed, it's Type · the mic (or double-tap and hold
// Space) · Practise the flow. It opens into a bar for the change: on Type, on a part's Fix (listening), when what you said is written down,
// or when Ennam asks back. What you said shows read only, with a pencil to edit it; Type opens it ready to type.
// Each part's Fix adds a chip with its own words; one Apply runs them all.
export const FixDock = forwardRef<HTMLInputElement, {
  flow: Flow;
  fixes: Fixes;
  onFixes: (fixes: Fixes) => void;
  working: string | null;
  error: string | null;
  receipt: Receipt | null;
  asked: Asked | null;
  onAskDone: () => void;
  onApply: () => void;
  onUndo: (version: number) => void;
  onDismiss: () => void;
  /** "Practise the flow": the talk looks good, on to Flow. */
  onConfirm: () => void;
}>(function FixDock({ flow, fixes, onFixes, working, error, receipt, asked, onAskDone, onApply, onUndo, onDismiss, onConfirm }, inputRef) {
  const { id: talkId = "" } = useParams();
  const active = fixes.list[fixes.active];
  const parts = fixes.list.filter((f) => f.part !== null);
  const count = ready(fixes).length;
  const label = (part: number) => `Part ${part + 1} · ${flow.segments[part]?.title ?? ""}`;
  const [typing, setTyping] = useState(false);
  /** Fix tried to listen and couldn't (mic blocked or missing), so the bar is ready to type instead. */
  const [noMic, setNoMic] = useState(false);
  /** The words in the bar came from your voice: shown read only until you press the pencil. */
  const [spoken, setSpoken] = useState(false);
  const box = (): HTMLInputElement | null => (inputRef && "current" in inputRef ? inputRef.current : null);
  const say = (text: string) => { onFixes(setText(fixes, [active?.text.trim(), text].filter(Boolean).join(" "))); setSpoken(true); };
  const open = typing || spoken || parts.length > 0 || count > 0 || asked !== null || Boolean(active?.text.trim());
  const editable = !spoken;
  const edit = () => { setSpoken(false); window.setTimeout(() => { box()?.focus(); const v = box()?.value.length ?? 0; box()?.setSelectionRange(v, v); }, 0); };
  const close = () => { setTyping(false); setSpoken(false); setNoMic(false); };
  // A part's Fix opens the bar listening for that part's change (Ennam is voice first). It's ready to type
  // instead when the part already has words, when this browser can't record, or when the mic is blocked.
  const partsBefore = useRef(parts.length);
  useEffect(() => {
    const added = parts.length > partsBefore.current;
    partsBefore.current = parts.length;
    if (parts.length === 0) return;
    setSpoken(false);
    const typeIt = () => window.setTimeout(() => box()?.focus(), 0);
    const recorder = useRecorder.getState();
    const busy = recorder.status === "recording" || recorder.status === "paused" || recorder.status === "transcribing";
    if (!added || active?.text.trim() || !recorder.supported || busy || working) { if (!busy) typeIt(); return; }
    void recorder.start({ kind: "fix", talkId }).then(() => {
      const listening = useRecorder.getState().status === "recording";
      setNoMic(!listening);
      if (listening) document.querySelector<HTMLButtonElement>(".composer .mic.on")?.focus();
      else typeIt();
    });
  }, [fixes.active, parts.length]);
  // Applied (the change notice arrives): the bar closes. Clearing the box yourself keeps it open.
  useEffect(() => { if (receipt) { setTyping(false); setSpoken(false); setNoMic(false); } }, [receipt]);

  return (
    <>
      {working && <div className="working"><span className="spin" />{working}</div>}
      {!working && error && (
        <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error}</span>
          {count > 0 && <button type="button" className="btn sm" style={{ marginLeft: "auto", flex: "none" }} onClick={onApply}><Icon name="undo" size="sm" /> Try again</button>}
        </div>
      )}
      {!working && noMic && <p className="note" aria-live="polite"><Icon name="info" size="sm" /><span>The microphone isn't available, so type the change.</span></p>}
      {!working && !error && asked && <AskCard asked={asked} onDone={onAskDone} onType={() => { setTyping(true); edit(); }} />}
      {!working && !error && receipt && <ReceiptCard receipt={receipt} onUndo={() => receipt.undoTo !== null && onUndo(receipt.undoTo)} onDismiss={onDismiss} />}
      {open ? (
        <>
          {!working && !receipt && !asked && !active?.text.trim() && (
            <div className="tries"><span className="faint" style={{ fontSize: 13, flex: "none" }}>Try saying</span>
              {TRIES.map((t) => <button type="button" className="chip" key={t} onClick={() => { onFixes(setText(fixes, t)); setSpoken(false); }}>{t}</button>)}
            </div>
          )}
          {parts.length > 0 && (
            <div className="fix-chips" role="group" aria-label="Parts to change">
              {fixes.list.map((f, i) => f.part === null ? null : (
                <span key={f.part} className={`tchip${i === fixes.active ? " on" : ""}`}>
                  <button type="button" className="tchip-pick" aria-pressed={i === fixes.active} onClick={() => onFixes({ ...fixes, active: i })}>
                    {label(f.part)}{f.text.trim() ? <Icon name="check" size="sm" /> : null}
                  </button>
                  <button type="button" aria-label={`Don't change part ${f.part + 1}`} onClick={() => onFixes(removeFix(fixes, i))}><Icon name="x" size="sm" /></button>
                </span>
              ))}
            </div>
          )}
          <form className={`composer${editable ? "" : " said"}`} onSubmit={(e) => { e.preventDefault(); onApply(); }}>
            <VoiceInput onText={say} disabled={working !== null} />
            <input ref={inputRef} type="text" aria-label="Change the talk" value={active?.text ?? ""} readOnly={!editable}
              onChange={(e) => onFixes(setText(fixes, e.target.value))}
              placeholder={active?.part != null ? `What should change in part ${active.part + 1}?` : "Change the talk: say or type it, in any language"} />
            {!editable && <button type="button" className="icon-btn" aria-label="Edit the change" title="Edit what you said" onClick={edit}><Icon name="pencil" size="sm" /></button>}
            <button type="submit" className="btn primary" disabled={!count || working !== null}>{count > 1 ? `Apply ${count}` : "Apply"}</button>
            {parts.length === 0 && !asked && <button type="button" className="icon-btn" aria-label="Close the change" title="Close" onClick={() => { close(); onFixes(setText(fixes, "")); }}><Icon name="x" size="sm" /></button>}
          </form>
        </>
      ) : (
        <div className="fix-bar">
          <button type="button" className="btn" disabled={working !== null} onClick={() => { setTyping(true); edit(); }}><Icon name="type" size="sm" /> Type</button>
          <VoiceInput onText={say} disabled={working !== null} big />
          <button type="button" className="btn primary" onClick={onConfirm}><Icon name="check" size="sm" /> Practise the flow</button>
        </div>
      )}
      <p className="hold-hint">Double-tap and hold <kbd>Space</kbd> to talk; let go to write it down.</p>
    </>
  );
});
