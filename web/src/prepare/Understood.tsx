import { useState } from "react";
import type { Question, Understanding } from "../api/types";
import { useRecorder } from "../store/useRecorder";
import { Icon } from "../ui/Icon";
import { questionState, titleNote } from "./understanding";

export type ReadError = { message: string; retry: boolean };

/** What Ennam understood from the brief (K2, DESIGN.md §10): its summary, the title, or reading it now. */
export function Understood({ understanding, reading, error, title, source, files, onRead, onUseTitle }: {
  understanding: Understanding | null;
  reading: boolean;
  error: ReadError | null;
  title: string;
  source: "voice" | "text";
  files: number;
  onRead: () => void;
  onUseTitle: (title: string) => void;
}): React.ReactElement | null {
  const from = `your ${source}${files ? ` and ${files === 1 ? "1 file" : `${files} files`}` : ""}`;
  if (reading) {
    return (
      <div className="understood" aria-live="polite">
        <div className="row muted"><span className="spin" /> Reading {files ? "your files and your brief" : "your brief"}…</div>
        <div style={{ display: "grid", gap: 10 }} aria-hidden="true">
          {[92, 76, 84, 58].map((w) => <div className="skel" key={w} style={{ width: `${w}%` }} />)}
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className={error.retry ? "alert" : "note"} role={error.retry ? "alert" : undefined}><Icon name="info" size="sm" /><span>{error.message}</span>
        {error.retry && <button type="button" className="btn sm" style={{ marginLeft: "auto", flex: "none" }} onClick={onRead}><Icon name="undo" size="sm" /> Try again</button>}
      </div>
    );
  }
  if (!understanding) {
    return (
      <div className="row">
        <button type="button" className="btn" onClick={onRead}><Icon name="wand" size="sm" /> Let Ennam read your brief</button>
        <span className="faint" style={{ fontSize: 13 }}>It fills in the choices below and asks what's missing.</span>
      </div>
    );
  }
  const note = titleNote(understanding, title);
  return (
    <div className="understood">
      <div className="bubble ennam">
        <span className="lbl">Here's what I understood · from {from}</span>
        <p className="lead">{understanding.summary}</p>
      </div>
      {note?.kind === "named" && <p className="faint" style={{ fontSize: 14 }}><Icon name="check" size="sm" /> Ennam named the talk <q>{note.title}</q>.</p>}
      {note?.kind === "suggested" && (
        <div className="row" style={{ gap: 8 }}>
          <span className="muted" style={{ fontSize: 14 }}>Ennam suggests the title <q>{note.title}</q>.</span>
          <button type="button" className="btn sm ghost" onClick={() => onUseTitle(note.title)}>Use this title</button>
        </div>
      )}
      {!understanding.current && (
        <p className="note"><Icon name="info" size="sm" /><span>{understanding.changed === "files" ? "Your files changed after Ennam read them." : "Your brief changed after Ennam read it."}</span>
          <button type="button" className="btn sm" style={{ marginLeft: "auto", flex: "none" }} onClick={onRead}><Icon name="wand" size="sm" /> Read it again</button>
        </p>
      )}
    </div>
  );
}

/** The "Ennam asks" cards: Answer by voice, Type answer or Skip. All optional. */
export function AskList({ understanding, answering, onVoice, onSave }: {
  understanding: Understanding;
  answering: string | null;
  onVoice: (id: string) => void;
  onSave: (answers: Record<string, string>, skipped: string[]) => void;
}): React.ReactElement | null {
  const { questions, answers, skipped } = understanding;
  if (!questions.length) return null;
  const answered = questions.filter((q) => questionState(understanding, q) === "answered").length;
  const answer = (id: string, text: string) => onSave({ ...answers, [id]: text }, skipped.filter((s) => s !== id));
  const skip = (id: string) => onSave(Object.fromEntries(Object.entries(answers).filter(([k]) => k !== id)), [...skipped, id]);
  const reopen = (id: string) => onSave(Object.fromEntries(Object.entries(answers).filter(([k]) => k !== id)), skipped.filter((s) => s !== id));
  return (
    <div>
      <div className="subh"><h3 id="ennam-asks">Ennam asks</h3><span className="faint" style={{ fontSize: 13 }}>{answered} of {questions.length} answered · all optional</span></div>
      <div className="ask-list" role="list" aria-labelledby="ennam-asks">
        {questions.map((q) => (
          <AskRow key={q.id} question={q} state={questionState(understanding, q)} answer={answers[q.id] ?? ""} listening={answering === q.id}
            onVoice={() => onVoice(q.id)} onAnswer={(text) => answer(q.id, text)} onSkip={() => skip(q.id)} onReopen={() => reopen(q.id)} />
        ))}
      </div>
    </div>
  );
}

function AskRow({ question, state, answer, listening, onVoice, onAnswer, onSkip, onReopen }: {
  question: Question; state: "open" | "answered" | "skipped"; answer: string; listening: boolean;
  onVoice: () => void; onAnswer: (text: string) => void; onSkip: () => void; onReopen: () => void;
}): React.ReactElement {
  const recorder = useRecorder();
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState(answer);
  const done = state !== "open";

  let body: React.ReactElement;
  if (listening && (recorder.status === "recording" || recorder.status === "paused")) {
    body = (
      <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <div className="bubble you" style={{ flex: 1 }}><span className="lbl">Listening</span><p>{recorder.transcript || "Start speaking…"}</p></div>
        <button type="button" className="mic sm on" aria-label="Stop and keep the answer" onClick={recorder.stop}><Icon name="stop" size="sm" /></button>
      </div>
    );
  } else if (listening && recorder.status === "transcribing") {
    body = <div className="row muted"><span className="spin" /> Writing it down…</div>;
  } else if (typing) {
    body = (
      <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onAnswer(text.trim()); setTyping(false); } }}>
        <input className="input" type="text" autoFocus maxLength={1000} aria-label={`Your answer: ${question.text}`} placeholder="Your answer, in any language"
          value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setTyping(false); }} />
        <button type="submit" className="btn primary sm" disabled={!text.trim()}>Save</button>
      </form>
    );
  } else if (state === "answered") {
    body = (
      <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <p className="answer" style={{ flex: 1 }}><span className="lbl">Noted</span> {answer}</p>
        <button type="button" className="btn sm ghost" onClick={() => { setText(answer); setTyping(true); }}><Icon name="pencil" size="sm" /> Change</button>
      </div>
    );
  } else if (state === "skipped") {
    body = (
      <div className="row">
        <p className="answer faint" style={{ flex: 1 }}>Skipped. Ennam won't guess this.</p>
        <button type="button" className="btn sm ghost" onClick={onReopen}>Answer it</button>
      </div>
    );
  } else {
    body = (
      <div className="row">
        {recorder.supported && <button type="button" className="btn sm voice" disabled={recorder.status !== "idle" && recorder.status !== "stopped"} onClick={onVoice}><Icon name="mic" size="sm" /> Answer by voice</button>}
        <button type="button" className="btn sm" onClick={() => { setText(""); setTyping(true); }}><Icon name="pencil" size="sm" /> Type answer</button>
        <button type="button" className="btn sm ghost" onClick={onSkip}>Skip</button>
      </div>
    );
  }
  return (
    <div className={`ask-card${done ? " done" : ""}`} role="listitem">
      <div className="q-head">
        <span className="q-ic" aria-hidden="true">{done ? <Icon name="check" size="sm" /> : "?"}</span>
        <div><p className="q-text">{question.text}</p>{question.why && <p className="q-why">{question.why}</p>}</div>
      </div>
      <div className="q-body">{body}</div>
    </div>
  );
}
