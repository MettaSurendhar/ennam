import { forwardRef, useEffect, useState } from "react";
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
  const start = useRecorder((r) => r.start);
  const supported = useRecorder((r) => r.supported);
  return (
    <div className="ask" role="alert">
      <p className="q"><span className="who ennam" style={{ marginRight: 8 }}><i />Ennam asks</span>{asked.question}</p>
      <p className="said">About <q>{asked.fix.text.trim()}</q>. Add your answer to the change, then Apply.</p>
      <div className="row">
        {supported && <button type="button" className="btn sm primary" onClick={() => void start()}><Icon name="mic" size="sm" /> Answer by voice</button>}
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

// The fix dock (K6, DESIGN.md §9): each part's Fix adds a chip with its own words; one Apply runs them all.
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
}>(function FixDock({ flow, fixes, onFixes, working, error, receipt, asked, onAskDone, onApply, onUndo, onDismiss }, inputRef) {
  const active = fixes.list[fixes.active];
  const parts = fixes.list.filter((f) => f.part !== null);
  const count = ready(fixes).length;
  const label = (part: number) => `Part ${part + 1} · ${flow.segments[part]?.title ?? ""}`;
  const say = (text: string) => onFixes(setText(fixes, [active?.text.trim(), text].filter(Boolean).join(" ")));

  return (
    <>
      {working && <div className="working"><span className="spin" />{working}</div>}
      {!working && error && (
        <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error}</span>
          {count > 0 && <button type="button" className="btn sm" style={{ marginLeft: "auto", flex: "none" }} onClick={onApply}><Icon name="undo" size="sm" /> Try again</button>}
        </div>
      )}
      {!working && !error && asked && (
        <AskCard asked={asked} onDone={onAskDone} onType={() => {
          const box = inputRef && "current" in inputRef ? inputRef.current : null;
          box?.focus();
          box?.setSelectionRange(box.value.length, box.value.length);
        }} />
      )}
      {!working && !error && receipt && <ReceiptCard receipt={receipt} onUndo={() => receipt.undoTo !== null && onUndo(receipt.undoTo)} onDismiss={onDismiss} />}
      {!working && !receipt && !asked && (
        <div className="tries"><span className="faint" style={{ fontSize: 13, flex: "none" }}>Try saying</span>
          {TRIES.map((t) => <button type="button" className="chip" key={t} onClick={() => onFixes(setText(fixes, t))}>{t}</button>)}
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
      <form className="composer" onSubmit={(e) => { e.preventDefault(); onApply(); }}>
        <VoiceInput onText={say} disabled={working !== null} />
        <input ref={inputRef} type="text" aria-label="Change the talk" value={active?.text ?? ""} onChange={(e) => onFixes(setText(fixes, e.target.value))}
          placeholder={active?.part != null ? `What should change in part ${active.part + 1}?` : "Change the talk: say or type it, in any language"} />
        <button type="submit" className="btn primary" disabled={!count || working !== null}>{count > 1 ? `Apply ${count}` : "Apply"}</button>
      </form>
      <p className="hold-hint">Hold left <kbd>Shift</kbd> and talk; let go to write it down.</p>
    </>
  );
});
