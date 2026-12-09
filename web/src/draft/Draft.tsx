import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiClientError } from "../api/client";
import type { Flow, Segment, SessionDetail } from "../api/types";
import { findSeq, normWord } from "../rehearse/normalize";
import { parseMarks, textTokens } from "../rehearse/script";
import { useSessions } from "../store/useSessions";
import { estSecs, fmt, hasTerm, keyTermsOf, lengthFit, pad2, plainText, roleLabel } from "../talk/model";
import { Icon } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";
import { canSpeak, speak, stopSpeaking } from "../ui/speak";
import { LengthCard } from "./LengthCard";

type Check = { kind: "flag"; index: number; note: string; quote?: string } | { kind: "question"; text: string };
type Receipt = { title: string; said: string; undoTo: number | null };
type Version = { id: string; version: number; created_by: string };
const CREATED_BY: Record<string, string> = { llm: "Drafted by Ennam", user: "Edited by you", restore: "Restored an earlier version", demo: "Sample draft" };
const TRIES = ["Make the opening a question", "Shorter, by 20 seconds", "Simpler words"];

// Words of a part, with must-say terms underlined (the mock's proseHtml).
function Prose({ text, terms }: { text: string; terms: string[] }): React.ReactElement {
  const words = parseMarks(text).flatMap((t) => ("word" in t ? [t.word] : []));
  const norm = words.map(normWord);
  const inTerm = new Set<number>();
  for (const term of terms) {
    const seq = textTokens(term);
    for (let a = findSeq(norm, seq); a >= 0; a = findSeq(norm, seq, a + 1)) seq.forEach((_, k) => inTerm.add(a + k));
  }
  const out: React.ReactNode[] = [];
  let a = 0;
  while (a < words.length) {
    const kt = inTerm.has(a);
    let b = a;
    while (b < words.length && inTerm.has(b) === kt) b++;
    const chunk = words.slice(a, b).join(" ");
    out.push(<span key={a}>{a > 0 ? " " : ""}{kt ? <span className="kt">{chunk}</span> : chunk}</span>);
    a = b;
  }
  return <p className="prose">{out}</p>;
}

export function Draft({ detail, onDuplicate }: { detail: SessionDetail & { latest_flow: NonNullable<SessionDetail["latest_flow"]> }; onDuplicate: () => void }): React.ReactElement {
  const navigate = useNavigate();
  const flow = detail.latest_flow.flow;
  const talkId = detail.session.id;
  const readOnly = detail.session.is_demo === 1;
  const terms = keyTermsOf(flow);
  const [check, setCheck] = useState<Check | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [working, setWorking] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const fit = lengthFit(flow);
  const okTerms = terms.filter((t) => hasTerm(flow, t)).length;
  const toConfirm = flow.flags.length + flow.questions.length;
  const confirm = () => navigate(`/talk/${talkId}/flow`);

  useEffect(() => stopSpeaking, []);
  useEffect(() => {
    if (readOnly) return;
    let live = true;
    void api.listVersions(talkId).then((rows) => { if (live) setVersions(rows as Version[]); }).catch(() => setVersions([]));
    return () => { live = false; };
  }, [talkId, readOnly, detail.latest_flow.id]);

  const apply = async (instruction: string, segmentIndex: number | null = target): Promise<void> => {
    const said = instruction.trim();
    if (!said || readOnly || working) return;
    const before = detail.latest_flow.version;
    const segment = segmentIndex !== null ? flow.segments[segmentIndex] : undefined;
    setWorking(true);
    setError(null);
    try {
      await api.reviseTalk(talkId, segment ? { instruction: said, segment_id: segment.id } : { instruction: said });
      await useSessions.getState().openSession(talkId);
      setReceipt({ title: segment ? `Changed part ${segmentIndex! + 1}, ${segment.title}.` : "Ennam changed the talk.", said, undoTo: before });
      setInput("");
      setTarget(null);
    } catch (e) {
      setError(e instanceof ApiClientError && e.code === "KEY_NOT_SET"
        ? "No AI key is set, so Ennam can't change the talk. Add your keys to .env and restart, or try the sample talks."
        : e instanceof Error ? e.message : "Ennam couldn't change the talk. Try again.");
    } finally {
      setWorking(false);
    }
  };

  const undo = async (version: number): Promise<void> => {
    await api.restoreVersion(talkId, version);
    await useSessions.getState().openSession(talkId);
    setReceipt(null);
    useSessions.setState({ status: "Undone. You're back to the previous version." });
  };

  const fixPart = (index: number) => { setTarget(index); setCheck(null); inputRef.current?.focus(); };

  return (
    <div className="split">
      <div className="doc">
        <div className="strip">
          <span className={`chipx${fit.fits ? "" : " you"}`}><Icon name="clock" size="sm" /> {fmt(fit.secs)}{fit.target ? ` of ${fmt(fit.target)}` : ""}</span>
          {terms.length > 0 && <span className="chipx"><Icon name="check" size="sm" /> {okTerms}/{terms.length} terms</span>}
          {toConfirm > 0 && <button type="button" className="chipx ennam" onClick={() => setCheck(firstCheck(flow))}><Icon name="flag" size="sm" /> {toConfirm} to confirm</button>}
        </div>
        <section className="paper">
          <div className="doc-h"><div><h2>Draft</h2><p className="muted">{readOnly ? "Your talk, part by part. Duplicate this sample to change it." : "Your talk, part by part. Tell Ennam what to change below."}</p></div></div>
          <div className="thread">
            {flow.segments.map((segment, i) => (
              <PartRow
                key={segment.id}
                segment={segment}
                index={i}
                flagged={flow.flags.some((f) => f.segment_id === segment.id)}
                targeted={target === i}
                terms={terms}
                readOnly={readOnly}
                onFix={() => fixPart(i)}
                onCheck={(note, quote) => setCheck({ kind: "flag", index: i, note, quote })}
                flags={flow.flags.filter((f) => f.segment_id === segment.id)}
              />
            ))}
          </div>
        </section>
        <div className="doc-end dup"><button type="button" className="btn primary lg" onClick={confirm}><Icon name="check" /> Looks good. Practise the flow</button></div>
        <div className="dock" role="region" aria-label="Change the talk">
          <div className="dock-in">
            {readOnly ? (
              <div className="ask"><p className="q"><span className="who ennam" style={{ marginRight: 8 }}><i />Sample</span>This sample is read only.</p><div className="row"><button type="button" className="btn sm primary" onClick={onDuplicate}><Icon name="copy" size="sm" /> Duplicate to edit</button></div></div>
            ) : (
              <>
                {working && <div className="working"><span className="spin" />Ennam is changing the talk…</div>}
                {!working && error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error}</span></div>}
                {!working && !error && receipt && (
                  <div className="receipt" role="status">
                    <span className="rc-ic"><Icon name="check" size="sm" /></span>
                    <div className="rc-body"><p className="rc-t">{receipt.title}</p><p className="rc-said">You said <q>{receipt.said}</q></p></div>
                    <div className="rc-act">
                      {receipt.undoTo !== null && <button type="button" className="btn sm ghost" onClick={() => void undo(receipt.undoTo!)}><Icon name="undo" size="sm" /><span className="only-d">Undo</span></button>}
                      <button type="button" className="icon-btn" aria-label="Dismiss" style={{ width: 34, height: 34 }} onClick={() => setReceipt(null)}><Icon name="x" size="sm" /></button>
                    </div>
                  </div>
                )}
                {!working && !receipt && (
                  <div className="tries"><span className="faint" style={{ fontSize: 13, flex: "none" }}>Try saying</span>
                    {TRIES.map((t) => <button type="button" className="chip" key={t} onClick={() => { setInput(t); inputRef.current?.focus(); }}>{t}</button>)}
                  </div>
                )}
                <form className="composer" onSubmit={(e) => { e.preventDefault(); void apply(input); }}>
                  {target !== null && (
                    <span className="tchip">Part {target + 1} · {flow.segments[target]?.title}<button type="button" aria-label="Change the whole talk instead" onClick={() => setTarget(null)}><Icon name="x" size="sm" /></button></span>
                  )}
                  <input ref={inputRef} type="text" aria-label="Change the talk" value={input} onChange={(e) => setInput(e.target.value)}
                    placeholder={target !== null ? "What should change in this part?" : "Change the talk: type it, in any language"} />
                  <button type="submit" className="btn primary" disabled={!input.trim() || working}>Apply</button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
      <aside className="panel" aria-label="Talk check">
        <LengthCard flow={flow} />
        {terms.length > 0 && (
          <div className="pcard">
            <div className="pc-h"><span className="eyebrow">Must-say terms</span><span className="faint" style={{ fontSize: 13 }}>{okTerms}/{terms.length}</span></div>
            <ul className="checks">{terms.map((t) => { const ok = hasTerm(flow, t); return <li key={t} className={ok ? "" : "no"}><Icon name={ok ? "check" : "x"} size="sm" />{t}</li>; })}</ul>
          </div>
        )}
        <div className="pcard">
          <div className="pc-h"><span className="eyebrow">To confirm</span><span className="faint" style={{ fontSize: 13 }}>{toConfirm}</span></div>
          {toConfirm === 0 && <p className="faint" style={{ fontSize: 14 }}>Nothing to confirm.</p>}
          {flow.flags.map((f) => {
            const index = flow.segments.findIndex((s) => s.id === f.segment_id);
            return <button type="button" className="todo" key={`${f.segment_id}-${f.note}`} onClick={() => setCheck({ kind: "flag", index, note: f.note, quote: f.quote })}><span>Part {index + 1}</span>{f.note}</button>;
          })}
          {flow.questions.map((q) => <button type="button" className="todo" key={q} onClick={() => setCheck({ kind: "question", text: q })}><span>Ennam asks</span>{q}</button>)}
        </div>
        {versions.length > 0 && (
          <div className="pcard">
            <div className="pc-h"><span className="eyebrow">Changes</span>
              {versions.length > 1 && <button type="button" className="btn sm ghost" onClick={() => void undo(versions[1]!.version)}><Icon name="undo" size="sm" /> Undo</button>}</div>
            <ol className="log">{versions.slice(0, 5).map((v) => <li key={v.id}>Version {v.version} · {CREATED_BY[v.created_by] ?? v.created_by}</li>)}</ol>
          </div>
        )}
        <button type="button" className="btn primary lg w100" onClick={confirm}><Icon name="check" /> Looks good. Practise the flow</button>
      </aside>
      {check && <CheckSheet check={check} flow={flow} readOnly={readOnly} onClose={() => setCheck(null)} onFix={fixPart} onAnswer={(instruction) => { setCheck(null); void apply(instruction, null); }} />}
    </div>
  );
}

const firstCheck = (flow: Flow): Check | null => {
  const f = flow.flags[0];
  if (f) return { kind: "flag", index: flow.segments.findIndex((s) => s.id === f.segment_id), note: f.note, quote: f.quote };
  const q = flow.questions[0];
  return q ? { kind: "question", text: q } : null;
};

function PartRow({ segment, index, flagged, targeted, terms, readOnly, onFix, onCheck, flags }: {
  segment: Segment; index: number; flagged: boolean; targeted: boolean; terms: string[]; readOnly: boolean;
  onFix: () => void; onCheck: (note: string, quote?: string) => void; flags: Flow["flags"];
}): React.ReactElement {
  const role = roleLabel(segment);
  return (
    <article className={`part${flagged ? " flagged" : ""}${targeted ? " targeted" : ""}`} id={`part-${index}`}>
      <span className="knot" />
      <header className="ph">
        <span className="pn">{pad2(index + 1)}</span>
        {role && <span className="role" data-r={role}>{role}</span>}
        <h3>{segment.title}</h3>
        <span className="pt">~{estSecs(segment.text)}s</span>
        {segment.edited_by_user && <span className="tag">Your words</span>}
        <span className="ptools">
          {!readOnly && <button type="button" className="tbtn you" title="Change this part" onClick={onFix}><Icon name="wand" size="sm" /><span className="only-d">Fix</span></button>}
          {canSpeak() && <button type="button" className="tbtn" title="Hear it" aria-label={`Hear part ${index + 1}`} onClick={() => speak(plainText(segment.text))}><Icon name="volume" size="sm" /></button>}
        </span>
      </header>
      <Prose text={segment.text} terms={terms} />
      {flags.map((f) => (
        <button type="button" className="flag" key={f.note} onClick={() => onCheck(f.note, f.quote)}>
          <span className="flag-ic">?</span>
          <span><b>Check before presenting</b>{f.note}</span>
          <span className="go">Check <Icon name="arrowR" size="sm" /></span>
        </button>
      ))}
    </article>
  );
}

function CheckSheet({ check, flow, readOnly, onClose, onFix, onAnswer }: {
  check: Check; flow: Flow; readOnly: boolean; onClose: () => void; onFix: (index: number) => void; onAnswer: (instruction: string) => void;
}): React.ReactElement {
  const [answer, setAnswer] = useState("");
  const part = check.kind === "flag" ? flow.segments[check.index] : undefined;
  return (
    <Sheet title="Check before presenting" onClose={onClose}>
      {part && <p className="eyebrow">Part {check.kind === "flag" ? check.index + 1 : ""} · {part.title}</p>}
      <p style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.4 }}>{check.kind === "flag" ? check.note : check.text}</p>
      {check.kind === "flag" && check.quote && <p className="muted">The words to check: <q>{check.quote}</q></p>}
      {readOnly && <p className="note"><Icon name="info" size="sm" /><span>This sample is read only. Duplicate it to change the talk.</span></p>}
      {!readOnly && check.kind === "flag" && (
        <div className="row"><button type="button" className="btn primary" onClick={() => onFix(check.index)}><Icon name="wand" size="sm" /> Fix this part</button><button type="button" className="btn" onClick={onClose}><Icon name="check" size="sm" /> It’s right</button></div>
      )}
      {!readOnly && check.kind === "question" && (
        <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); if (answer.trim()) onAnswer(`The speaker answered "${check.text}": "${answer.trim()}". Use this fact where it fits best. Change nothing else.`); }}>
          <input className="input" type="text" aria-label="Your answer" placeholder="Your answer, in any language" value={answer} onChange={(e) => setAnswer(e.target.value)} />
          <button type="submit" className="btn primary" disabled={!answer.trim()}>Use it</button>
        </form>
      )}
      {readOnly && <div className="row"><button type="button" className="btn" onClick={onClose}>Got it</button></div>}
    </Sheet>
  );
}
