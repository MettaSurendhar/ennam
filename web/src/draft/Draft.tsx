import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiClientError } from "../api/client";
import type { Flow, Segment, SessionDetail } from "../api/types";
import { findSeq, normWord } from "../rehearse/normalize";
import { textTokens } from "../rehearse/script";
import { useSessions } from "../store/useSessions";
import { estSecs, fmt, hasTerm, keyTermsOf, lengthFit, pad2, roleLabel } from "../talk/model";
import { Icon } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";
import { HearButton } from "../ui/HearButton";
import { stopSpeaking } from "../ui/speak";
import { FixDock, type Asked, type Receipt } from "./FixDock";
import { NO_FIXES, pickPart, ready, withoutApplied, type Fix, type Fixes } from "./fixes";
import { EditPart } from "./EditPart";
import { ChangesLeft } from "../prepare/FreeBeta";
import { useUsage } from "../store/useUsage";
import { LengthCard } from "./LengthCard";
import { insertedWords, wordsOf } from "./wordDiff";
import { ensureMarks } from "../flow/marks";

type Check = { kind: "flag"; index: number; note: string; quote?: string } | { kind: "question"; text: string };
type Version = { id: string; version: number; created_by: string; label: string | null; restored_from: number | null };
const CREATED_BY: Record<string, string> = { llm: "Changed by Ennam", user: "Edited by you", restore: "Restored an earlier version", demo: "Sample draft" };

/** The version on screen (after an Undo, the one it brought back) and whether Undo has somewhere to go (server: undoTarget). */
function onScreen(versions: readonly Version[]): { shown: number | null; canUndo: boolean } {
  const latest = versions[versions.length - 1];
  if (!latest) return { shown: null, canUndo: false };
  const shown = latest.restored_from ?? latest.version;
  return { shown, canUndo: versions.some((v) => v.version === shown - 1) };
}

/** How long the inserted-word band shows (DESIGN.md §9: it fades over 5 s). */
const INSERTED_MS = 5200;

// Words of a part, with must-say terms underlined (the mock's proseHtml) and words Ennam just inserted marked.
function Prose({ text, terms, inserted, onEdit }: { text: string; terms: string[]; inserted?: Set<number>; onEdit?: () => void }): React.ReactElement {
  const words = wordsOf(text);
  const norm = words.map(normWord);
  const inTerm = new Set<number>();
  for (const term of terms) {
    const seq = textTokens(term);
    for (let a = findSeq(norm, seq); a >= 0; a = findSeq(norm, seq, a + 1)) seq.forEach((_, k) => inTerm.add(a + k));
  }
  const out: React.ReactNode[] = [];
  let a = 0;
  const isIns = (i: number) => inserted?.has(i) ?? false;
  while (a < words.length) {
    const kt = inTerm.has(a);
    const ins = isIns(a);
    let b = a;
    while (b < words.length && inTerm.has(b) === kt && isIns(b) === ins) b++;
    const chunk = words.slice(a, b).join(" ");
    const shown = kt ? <span className="kt">{chunk}</span> : chunk;
    out.push(<span key={a}>{a > 0 ? " " : ""}{ins ? <mark className="ins">{shown}</mark> : shown}</span>);
    a = b;
  }
  // Clicking the words edits them (DESIGN.md §9); the part's Edit tool does the same from the keyboard.
  return <p className="prose" onClick={onEdit}>{out}</p>;
}

export function Draft({ detail, onDuplicate }: { detail: SessionDetail & { latest_flow: NonNullable<SessionDetail["latest_flow"]> }; onDuplicate: () => void }): React.ReactElement {
  const navigate = useNavigate();
  /** A version picked in Changes, shown read only until it's chosen or left. */
  const [viewing, setViewing] = useState<{ version: number; label: string; flow: Flow } | null>(null);
  const flow = viewing?.flow ?? detail.latest_flow.flow;
  const talkId = detail.session.id;
  const readOnly = detail.session.is_demo === 1;
  const locked = readOnly || viewing !== null;
  const terms = keyTermsOf(flow);
  const [check, setCheck] = useState<Check | null>(null);
  const [fixes, setFixes] = useState<Fixes>(NO_FIXES);
  const [working, setWorking] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [inserted, setInserted] = useState<Record<string, Set<number>>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fit = lengthFit(flow);
  const okTerms = terms.filter((t) => hasTerm(flow, t)).length;
  const toConfirm = flow.flags.length + flow.questions.length;
  // Practise the flow: unmarked parts (hand edits) get their marks first, so the Flow opens marked.
  const confirm = async (): Promise<void> => {
    await ensureMarks(talkId, flow, readOnly);
    navigate(`/talk/${talkId}/flow`);
  };

  useEffect(() => stopSpeaking, []);
  useEffect(() => {
    if (!Object.keys(inserted).length) return;
    const timer = window.setTimeout(() => setInserted({}), INSERTED_MS);
    return () => window.clearTimeout(timer);
  }, [inserted]);
  useEffect(() => {
    if (readOnly) return;
    let live = true;
    void api.listVersions(talkId).then((rows) => { if (live) setVersions(rows as Version[]); }).catch(() => setVersions([]));
    return () => { live = false; };
  }, [talkId, readOnly, detail.latest_flow.id]);
  useEffect(() => { setViewing(null); }, [detail.latest_flow.id]);

  /** Changes: open a version to look at it; the latest closes the view. */
  const view = async (v: Version): Promise<void> => {
    if (v.version === detail.latest_flow.version) { setViewing(null); return; }
    try {
      const got = await api.getVersion(talkId, v.version);
      setViewing({ version: v.version, label: v.label ?? CREATED_BY[v.created_by] ?? v.created_by, flow: got.flow });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      useSessions.setState({ status: e instanceof Error ? e.message : "Ennam couldn't open that version." });
    }
  };
  /** "Use this version": it becomes the talk (a new latest version), so Flow and Rehearse go on from it. */
  const useVersion = async (version: number): Promise<void> => {
    await api.restoreVersion(talkId, version);
    await useSessions.getState().openSession(talkId);
    setViewing(null);
    useSessions.setState({ status: `Version ${version} is your talk now.` });
  };

  /**
   * Runs the fixes one by one (each a revise call), then one notice; Undo goes back to before the first.
   * If Ennam asks back, the run stops there: that fix stays in the dock with the question above it.
   */
  const apply = async (list: Fix[]): Promise<void> => {
    if (!list.length || readOnly || working) return;
    const before = detail.latest_flow.version;
    const done: Fix[] = [];
    const summaries: string[] = [];
    const changed = new Set<string>();
    setError(null);
    setAsked(null);
    try {
      for (const [n, fix] of list.entries()) {
        const segment = fix.part !== null ? flow.segments[fix.part] : undefined;
        setWorking(list.length > 1 ? `Ennam is changing the talk (${n + 1} of ${list.length})…` : "Ennam is changing the talk…");
        const result = await api.reviseTalk(talkId, segment ? { instruction: fix.text.trim(), segment_id: segment.id } : { instruction: fix.text.trim() });
        if ("ask" in result) {
          setAsked({ question: result.ask, fix });
          break;
        }
        done.push(fix);
        if (result.summary) summaries.push(result.summary);
        (result.changed_segment_ids ?? []).forEach((id) => changed.add(id));
      }
    } catch (e) {
      setError(e instanceof ApiClientError && e.code === "KEY_NOT_SET"
        ? "No AI key is set, so Ennam can't change the talk. Add your keys to .env and restart, or try the sample talks."
        : `${done.length ? `Changed ${done.length} of ${list.length}. ` : ""}${e instanceof Error ? e.message : "Ennam couldn't change the talk. Try again."}`);
    } finally {
      setWorking(null);
      void useUsage.getState().load();
    }
    // The fix that stopped the run (a question back or an error) becomes the one in the input.
    const stopped = list[done.length];
    setFixes((current) => {
      const left = withoutApplied(current, done);
      const at = stopped ? left.list.indexOf(stopped) : -1;
      return at >= 0 ? { ...left, active: at } : left;
    });
    if (!done.length) return;
    await useSessions.getState().openSession(talkId);
    const after = useSessions.getState().active?.latest_flow?.flow;
    if (after) {
      setInserted(Object.fromEntries([...changed].flatMap((id) => {
        const next = after.segments.find((s) => s.id === id);
        return next ? [[id, insertedWords(flow.segments.find((s) => s.id === id)?.text ?? "", next.text)]] : [];
      })));
    }
    const parts = done.flatMap((f) => (f.part !== null ? [`part ${f.part + 1}, ${flow.segments[f.part]?.title ?? ""}`] : []));
    const whole = done.some((f) => f.part === null);
    setReceipt({
      title: parts.length ? `Changed ${parts.join(" and ")}${whole ? ", and the whole talk" : ""}.` : "Ennam changed the talk.",
      said: done.map((f) => f.text.trim()),
      summaries,
      undoTo: before,
    });
  };

  /** The change notice's Undo: back to the version before that batch of fixes. */
  const undoTo = async (version: number): Promise<void> => {
    await api.restoreVersion(talkId, version);
    await useSessions.getState().openSession(talkId);
    setReceipt(null);
    useSessions.setState({ status: `Undone. You're back to version ${version}.` });
  };

  /** The Changes list's Undo: one step back each time (POST /undo). */
  const undo = async (): Promise<void> => {
    try {
      await api.undo(talkId);
      await useSessions.getState().openSession(talkId);
      setReceipt(null);
      useSessions.setState({ status: "Undone. You're one step back." });
    } catch (e) {
      useSessions.setState({ status: e instanceof Error ? e.message : "Ennam couldn't undo that. Try again." });
    }
  };
  const history = onScreen(versions);

  // The dock then listens for the change (FixDock), or gets the cursor where it can't.
  const fixPart = (index: number) => { setFixes((f) => pickPart(f, index)); setCheck(null); };

  /** "Looks good" on a flag: the speaker checked it, so it goes (a version made by the user, which Undo can take back). */
  const looksGood = async (flag: { segment_id: string; note: string }): Promise<void> => {
    setCheck(null);
    try {
      await api.dismissFlag(talkId, flag);
      await useSessions.getState().openSession(talkId);
      useSessions.setState({ status: "Marked as checked." });
    } catch (e) {
      useSessions.setState({ status: e instanceof Error ? e.message : "Ennam couldn't save that. Try again." });
    }
  };

  return (
    <div className="split">
      <div className="doc">
        <div className="strip">
          <span className={`chipx${fit.fits ? "" : " you"}`}><Icon name="clock" size="sm" /> {fmt(fit.secs)}{fit.target ? ` of ${fmt(fit.target)}` : ""}</span>
          {terms.length > 0 && <span className="chipx"><Icon name="check" size="sm" /> {okTerms}/{terms.length} terms</span>}
          {toConfirm > 0 && <button type="button" className="chipx ennam" onClick={() => setCheck(firstCheck(flow))}><Icon name="flag" size="sm" /> {toConfirm} to confirm</button>}
        </div>
        <section className="paper">
          <div className="doc-h"><div><h2>Draft</h2><p className="muted">{readOnly ? "Your talk, part by part. Duplicate this sample to change it." : "Your talk, part by part. Tell Ennam what to change below."}</p></div>
            <HearButton id="draft-all" use="talk" text={flow.segments.map((s) => s.text).join(" ")} label="Hear the whole talk" className="btn sm" what="" />
          </div>
          {viewing && (
            <div className="version-view" role="status">
              <span><strong>Version {viewing.version}</strong> · {viewing.label}. You're looking at an earlier version.</span>
              <div className="row">
                <button type="button" className="btn sm" onClick={() => setViewing(null)}>Back to the latest</button>
                <button type="button" className="btn sm primary" onClick={() => void useVersion(viewing.version)}>Use this version</button>
              </div>
            </div>
          )}
          <div className="thread">
            {flow.segments.map((segment, i) => (
              <PartRow
                key={segment.id}
                segment={segment}
                index={i}
                flagged={flow.flags.some((f) => f.segment_id === segment.id)}
                targeted={fixes.list.some((f) => f.part === i)}
                terms={terms}
                readOnly={locked}
                onFix={() => fixPart(i)}
                onCheck={(note, quote) => setCheck({ kind: "flag", index: i, note, quote })}
                onLooksGood={(note) => void looksGood({ segment_id: segment.id, note })}
                flags={flow.flags.filter((f) => f.segment_id === segment.id)}
                inserted={inserted[segment.id]}
                editing={editing === segment.id}
                onEdit={(on) => setEditing(on ? segment.id : null)}
                talkId={talkId}
              />
            ))}
          </div>
        </section>
        <div className="dock" role="region" aria-label="Change the talk">
          <div className="dock-in">
            {viewing ? (
              <div className="ask"><p className="q">Choose this version to change it, or go back to the latest.</p></div>
            ) : readOnly ? (
              <div className="ask"><p className="q"><span className="who ennam" style={{ marginRight: 8 }}><i />Sample</span>This sample is read only.</p><div className="row"><button type="button" className="btn sm primary" onClick={onDuplicate}><Icon name="copy" size="sm" /> Duplicate to edit</button><button type="button" className="btn sm" onClick={confirm}><Icon name="check" size="sm" /> Practise the flow</button></div></div>
            ) : (
              <>
                <FixDock ref={inputRef} flow={flow} fixes={fixes} onFixes={setFixes} working={working} error={error} receipt={receipt} onConfirm={confirm}
                  asked={asked} onAskDone={() => setAsked(null)}
                  onApply={() => void apply(ready(fixes))} onUndo={(v) => void undoTo(v)} onDismiss={() => setReceipt(null)} />
                <ChangesLeft />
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
              {history.canUndo && <button type="button" className="btn sm ghost" onClick={() => void undo()}><Icon name="undo" size="sm" /> Undo</button>}</div>
            <ol className="log" aria-label="Versions, newest first">{[...versions].reverse().slice(0, 5).map((v) => {
              const shown = viewing ? viewing.version === v.version : v.version === versions[versions.length - 1]?.version;
              return (
                <li key={v.id} aria-current={shown ? "true" : undefined}>
                  <button type="button" className="vlink" aria-pressed={shown} title="Open this version" onClick={() => void view(v)}>
                    Version {v.version} · {v.label ?? CREATED_BY[v.created_by] ?? v.created_by}
                  </button>
                </li>
              );
            })}</ol>
          </div>
        )}
      </aside>
      {check && <CheckSheet check={check} flow={flow} readOnly={readOnly} onClose={() => setCheck(null)} onFix={fixPart}
        onLooksGood={(index, note) => { const id = flow.segments[index]?.id; if (id) void looksGood({ segment_id: id, note }); }} onAnswer={(instruction) => { setCheck(null); void apply([{ part: null, text: instruction }]); }} />}
    </div>
  );
}

const firstCheck = (flow: Flow): Check | null => {
  const f = flow.flags[0];
  if (f) return { kind: "flag", index: flow.segments.findIndex((s) => s.id === f.segment_id), note: f.note, quote: f.quote };
  const q = flow.questions[0];
  return q ? { kind: "question", text: q } : null;
};

function PartRow({ segment, index, flagged, targeted, terms, readOnly, onFix, onCheck, onLooksGood, flags, inserted, editing, onEdit, talkId }: {
  segment: Segment; index: number; flagged: boolean; targeted: boolean; terms: string[]; readOnly: boolean;
  onFix: () => void; onCheck: (note: string, quote?: string) => void; onLooksGood: (note: string) => void; flags: Flow["flags"];
  inserted?: Set<number>; editing: boolean; onEdit: (on: boolean) => void; talkId: string;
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
        {segment.edited_by_user && <span className="tag">Edited by you</span>}
        <span className="ptools">
          {!readOnly && <button type="button" className="tbtn you" title="Change this part" onClick={onFix}><Icon name="wand" size="sm" /><span className="only-d">Fix</span></button>}
          {!readOnly && !editing && <button type="button" className="tbtn" title="Edit the words yourself" aria-label={`Edit part ${index + 1}`} onClick={() => onEdit(true)}><Icon name="pencil" size="sm" /><span className="only-d">Edit</span></button>}
          <HearButton id={`draft-${segment.id}`} use="part" text={segment.text} what={`part ${index + 1}`} />
        </span>
      </header>
      {editing
        ? <EditPart talkId={talkId} segment={segment} index={index} onDone={() => onEdit(false)} />
        : <Prose text={segment.text} terms={terms} inserted={inserted} onEdit={readOnly ? undefined : () => onEdit(true)} />}
      {flags.map((f) => (
        <div key={f.note}>
          <button type="button" className="flag" onClick={() => onCheck(f.note, f.quote)}>
            <span className="flag-ic">?</span>
            <span><b>Check before presenting</b>{f.note}</span>
            <span className="go">Check <Icon name="arrowR" size="sm" /></span>
          </button>
          {!readOnly && (
            <div className="flag-acts">
              <button type="button" className="btn sm ghost" onClick={() => onLooksGood(f.note)}><Icon name="check" size="sm" /> Looks good</button>
              <button type="button" className="btn sm ghost" onClick={onFix}><Icon name="wand" size="sm" /> Fix it</button>
            </div>
          )}
        </div>
      ))}
    </article>
  );
}

function CheckSheet({ check, flow, readOnly, onClose, onFix, onLooksGood, onAnswer }: {
  check: Check; flow: Flow; readOnly: boolean; onClose: () => void; onFix: (index: number) => void;
  onLooksGood: (index: number, note: string) => void; onAnswer: (instruction: string) => void;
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
        <div className="row"><button type="button" className="btn primary" onClick={() => onFix(check.index)}><Icon name="wand" size="sm" /> Fix this part</button><button type="button" className="btn" onClick={() => onLooksGood(check.index, check.note)}><Icon name="check" size="sm" /> Looks good</button></div>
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
