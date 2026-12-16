import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, ApiClientError } from "../api/client";
import type { SessionDetail, Understanding } from "../api/types";
import { talkLanguage } from "../rehearse/score";
import { recorderActive, recorderBusy, useRecorder } from "../store/useRecorder";
import { useSessions } from "../store/useSessions";
import { DEFAULT_PROFILE, type TalkProfile } from "../lib/profile";
import { fmt } from "../talk/model";
import { Icon } from "../ui/Icon";
import { DraftsLeft, PasteScriptLink } from "./FreeBeta";
import { useUsage } from "../store/useUsage";
import { Materials } from "./Materials";
import { ProfileChips } from "./ProfileChips";
import { answersForDraft, mergeTerms } from "./understanding";
import { useHoldSpace } from "./useHoldSpace";
import { AskList, Understood, type ReadError } from "./Understood";

const DRAFT_STEPS = ["Reading your brief", "Writing for your audience", "Checking every number"];
const EXAMPLE = "Final review ku oru one and half minute talk venum, professors munnadi. Namma QR attendance app pathi…";

const LANG_LABEL = { ta: "Tamil or Tanglish", hi: "Hindi or Hinglish", en: "English" } as const;
const langLabel = (text: string): string => LANG_LABEL[talkLanguage(text)];
const listening = (label: string): React.ReactElement => (
  <span className="lbl" style={{ display: "flex", gap: 10, alignItems: "center" }}>{label} <span className="bars" aria-hidden="true"><i /><i /><i /><i /><i /></span></span>
);

// Prepare: your brief on the left (speak it, or type it from the dock; add files under "Add files"), and what
// Ennam understood on the right. Once the brief is saved, Ennam reads it (K2): it fills the profile chips, the
// must-say terms and the title, and asks what's missing. The speaker can still change every chip by hand (K3).
export function Prepare({ detail }: { detail: SessionDetail }): React.ReactElement {
  const navigate = useNavigate();
  const recorder = useRecorder();
  const talkId = detail.session.id;
  const readOnly = detail.session.is_demo === 1;
  const saved = detail.messages.find((m) => m.kind === "transcript")?.content ?? "";
  /** The dock is a text box instead of the mic: "Type", or "Edit the text". */
  const [search] = useSearchParams();
  const [typing, setTyping] = useState(() => !readOnly && !saved && (!recorder.supported || search.get("type") === "1"));
  const [text, setText] = useState(saved);
  const fileCount = detail.materials?.length ?? 0;
  const [showFiles, setShowFiles] = useState(false);
  const [showNeeds, setShowNeeds] = useState(false);
  const [profile, setProfile] = useState<TalkProfile>(() => detail.profile ?? { ...DEFAULT_PROFILE, target_seconds: detail.session.target_seconds ?? 120 });
  const [terms, setTerms] = useState<string[]>(() => {
    const own = savedTerms(detail);
    return own.length ? own : detail.understanding?.key_terms ?? [];
  });
  const [understanding, setUnderstanding] = useState<Understanding | null>(detail.understanding ?? null);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<ReadError | null>(null);
  /** The question being answered by voice: the recording goes to it, not to the brief. */
  const answering = recorder.target?.kind === "answer" && recorder.target.talkId === talkId ? recorder.target.questionId : null;
  const [drafting, setDrafting] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(false);
  /** The free AI is used up: rehearsing your own script still works. */
  const [usedUp, setUsedUp] = useState(false);
  const noDraftsLeft = useUsage((s) => s.drafts?.left === 0);
  const recording = recorder.status === "recording" || recorder.status === "paused";

  // A recording started on another page or talk keeps going: opening Prepare leaves it alone.
  useEffect(() => {
    if (!recorderBusy(useRecorder.getState())) recorder.reset();
    let live = true;
    void api.getHealth().then((h) => { if (live) recorder.setGroqAvailable(h.stt.groqConfigured); }).catch(() => recorder.setGroqAvailable(false));
    return () => { live = false; };
  }, [talkId]);

  useEffect(() => { setText(saved); }, [saved]);
  useEffect(() => { setUnderstanding(detail.understanding ?? null); }, [detail.understanding]);

  // When this talk's recording ends with words, keep them as the brief, or as the answer being given: now, or when
  // you come back here if you stopped it on another page.
  useEffect(() => {
    const t = recorder.target;
    if (recorder.status !== "stopped" || readOnly || !t || t.talkId !== talkId || t.kind === "fix") return;
    const said = recorder.transcript.trim();
    if (t.kind === "answer") {
      if (said && understanding) void saveAnswers({ ...understanding.answers, [t.questionId]: said }, understanding.skipped.filter((id) => id !== t.questionId));
      recorder.reset();
      return;
    }
    recorder.consume();
    if (said) void saveBrief(said, true);
  }, [recorder.status, recorder.target]);

  /** Ennam reads the saved brief (K2): the chips, terms and title take what it understood. */
  const read = async (): Promise<void> => {
    if (readOnly) return;
    setReading(true);
    setReadError(null);
    try {
      const result = await api.understand(talkId);
      setProfile(result.profile);
      setTerms((mine) => mergeTerms(mine, result.key_terms));
      await useSessions.getState().openSession(talkId);
      if (result.title_applied) void useSessions.getState().loadSessions(); // Home's list: nothing here waits for it
    } catch (e) {
      setReadError(e instanceof ApiClientError && e.code === "KEY_NOT_SET"
        ? { message: "No AI key is set, so Ennam can't read the brief. Choose the details below yourself.", retry: false }
        : { message: e instanceof Error ? e.message : "Ennam couldn't read the brief. Try again.", retry: !isUsedUp(e) });
    } finally {
      setReading(false);
    }
  };

  const saveAnswers = async (answers: Record<string, string>, skipped: string[]): Promise<void> => {
    if (!understanding) return;
    setUnderstanding({ ...understanding, answers, skipped });
    try {
      await api.saveAnswers(talkId, answers, skipped);
    } catch {
      useSessions.setState({ status: "Your answer couldn't be saved. Try again." });
    }
  };

  const saveBrief = async (value: string, spoken: boolean): Promise<void> => {
    const content = value.trim();
    if (!content || readOnly) return;
    await api.addMessage(talkId, { role: "user", kind: "transcript", content, meta: { language: talkLanguage(content), duration_ms: spoken ? recorder.elapsedMs : 0 } });
    await useSessions.getState().openSession(talkId);
    setTyping(false);
    useSessions.setState({ status: "Brief saved" });
    void read();
  };

  const draft = async (): Promise<void> => {
    const brief = saved.trim();
    if (!brief || readOnly) return;
    setError(null);
    setRetry(false);
    setUsedUp(false);
    setDrafting(0);
    const ticker = window.setInterval(() => setDrafting((n) => (n === null ? null : Math.min(DRAFT_STEPS.length - 1, n + 1))), 1400);
    try {
      await api.generateTalk(talkId, {
        transcript: brief,
        target_seconds: profile.target_seconds,
        profile,
        key_terms: terms,
        answers: answersForDraft(understanding),
        language: talkLanguage(brief),
      });
      await useSessions.getState().openSession(talkId);
      navigate(`/talk/${talkId}/draft`);
    } catch (e) {
      setUsedUp(isUsedUp(e));
      setRetry(!isUsedUp(e) && !(e instanceof ApiClientError && e.code === "KEY_NOT_SET"));
      setError(e instanceof ApiClientError && e.code === "KEY_NOT_SET"
        ? "No AI key is set, so Ennam can't draft the talk yet. Add your keys to .env and restart, or open a sample talk to see one."
        : e instanceof Error ? e.message : "The talk could not be drafted. Try again.");
    } finally {
      window.clearInterval(ticker);
      setDrafting(null);
      void useUsage.getState().load();
    }
  };

  const brief = saved;
  const hasDraft = Boolean(detail.latest_flow);
  const spoken = spokenBrief(detail);
  // What Ennam listens for shows until you speak or give it a brief; then it folds into the eye button.
  const needsFolded = Boolean(brief) || recording;
  // The "i" popover closes on a click outside it.
  useEffect(() => {
    if (!showNeeds) return;
    const away = (event: MouseEvent) => { if (!(event.target instanceof Element && event.target.closest(".pop-wrap"))) setShowNeeds(false); };
    document.addEventListener("click", away);
    return () => document.removeEventListener("click", away);
  }, [showNeeds]);

  // The Voice dock: Type on the left, the brief's mic in the middle, the draft on the right. Type turns the
  // whole dock into a text box, with the mic button to come back.
  const startBrief = () => void recorder.start({ kind: "brief", talkId });
  const mic = readOnly || !recorder.supported || answering !== null ? null
    : recording ? { label: "Stop recording", icon: "stop" as const, run: recorder.stop, on: true }
    : recorder.status === "transcribing" ? { label: "Turning your voice into text", icon: "mic" as const, run: null, on: false }
    : saved ? { label: "Say it again", icon: "mic" as const, run: startBrief, on: false }
    : { label: "Start speaking", icon: "mic" as const, run: startBrief, on: false };
  // Hold Space to talk: on while a brief can be recorded (it stays on while recording, so letting go stops it).
  useHoldSpace(!readOnly && !typing && recorder.supported && answering === null,
    () => { const r = useRecorder.getState(); if (!recorderActive(r)) void r.start({ kind: "brief", talkId }); },
    () => { const r = useRecorder.getState(); if (r.status === "recording" || r.status === "paused") r.stop(); });
  const openTyping = () => { setText(saved); setTyping(true); };
  const typedChanged = text.trim() !== "" && text.trim() !== saved.trim();

  let dock: React.ReactElement | null = null;
  if (readOnly) {
    dock = hasDraft ? (
      <div className="prep-dock" role="toolbar" aria-label="Your brief and the draft">
        <button type="button" className="btn primary lg" onClick={() => navigate(`/talk/${talkId}/draft`)}><Icon name="file" size="sm" /> See the draft</button>
      </div>
    ) : null;
  } else if (typing) {
    dock = (
      <form className="prep-dock typing" aria-label="Type your brief" onSubmit={(e) => { e.preventDefault(); if (typedChanged) void saveBrief(text, false); }}>
        {recorder.supported && <button type="button" className="dock-back" aria-label="Back to the mic" title="Back to the mic" onClick={() => setTyping(false)}><Icon name="mic" /></button>}
        <textarea aria-label="Your brief" autoFocus rows={Math.min(5, Math.max(1, Math.ceil(text.length / 70)))}
          placeholder="Type your brief, in any language. You can also dictate here with Wispr Flow."
          value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape" && recorder.supported) setTyping(false); }} />
        <button type="submit" className="btn primary lg" disabled={!typedChanged}>Save brief</button>
      </form>
    );
  } else {
    dock = (
      <div className="prep-dock" role="toolbar" aria-label="Your brief and the draft">
        <button type="button" className="btn" disabled={recording} onClick={openTyping}><Icon name="type" size="sm" /> Type</button>
        {mic && (
          <button type="button" className={`dock-mic${mic.on ? " on" : ""}`} aria-label={mic.label} disabled={!mic.run} onClick={mic.run ?? undefined}>
            <span className="dm-ic" aria-hidden="true"><Icon name={mic.icon} /></span><span className="dm-l">{mic.label}</span>
          </button>
        )}
        {mic && <span className="hold-space" aria-hidden="true">or double-tap and hold <kbd>Space</kbd></span>}
        <button type="button" className="btn primary lg" disabled={!brief.trim() || drafting !== null || recording || reading || noDraftsLeft} onClick={() => void draft()}>
          {drafting !== null ? <><span className="spin" /> Drafting…</> : <><Icon name="wand" /> {hasDraft ? "Draft it again" : "Draft my talk"}</>}
        </button>
      </div>
    );
  }

  const needs = (
    <div className="needs">
      <p style={{ fontSize: 16, color: "var(--ink)" }}>Ennam listens for four things, in any order:</p>
      <ul className="hints inline"><li>What the talk is for</li><li>Who will listen</li><li>How long</li><li>What it must include</li></ul>
      {!brief && <p className="example"><span className="lbl">Example</span>“{EXAMPLE}”</p>}
    </div>
  );

  return (
    <>
    <div className="prep">
      <section className="prep-col you">
        <div className="sec-h"><span className="who you"><i />You</span><h2>Your brief</h2></div>
        <div className="block">
          <div className="block-h">
            <h3>Tell Ennam about the talk</h3>
            <button type="button" className="btn sm ghost" aria-expanded={showFiles} aria-controls="brief-files" onClick={() => setShowFiles((v) => !v)}>
              <Icon name="upload" size="sm" /> {fileCount ? `Files · ${fileCount}` : readOnly ? "Files" : "Add files"}
            </button>
          </div>
          <BriefBody readOnly={readOnly} answering={answering !== null} saved={saved} onEdit={openTyping} />
          {showFiles && <div id="brief-files" className="brief-files"><Materials talkId={talkId} materials={detail.materials ?? []} readOnly={readOnly} /></div>}
          {!showFiles && fileCount > 0 && (
            <ul className="brief-file-names" aria-label="Your files">
              {(detail.materials ?? []).map((m) => <li key={m.id}><Icon name="file" size="sm" />{m.name}</li>)}
            </ul>
          )}
          {!recorder.supported && !readOnly && <p className="note"><Icon name="info" size="sm" /><span>This browser can't record speech. Type your brief below, or open Ennam in Chrome or Edge.</span></p>}
        </div>
      </section>

      <section className="prep-col" id="understood">
        <div className="sec-h">
          <span className="who ennam"><i />Ennam</span>
          <div className="spread" style={{ flexWrap: "nowrap" }}>
            <h2>{brief ? "What Ennam understood" : "What Ennam needs"}</h2>
            {needsFolded && (
              <span className="pop-wrap">
                <button type="button" className="icon-btn" aria-expanded={showNeeds} aria-controls="ennam-needs" aria-label="What Ennam listens for"
                  title="What Ennam listens for" onClick={() => setShowNeeds((v) => !v)}><Icon name="info" /></button>
                {showNeeds && <div className="needs-pop" id="ennam-needs" role="dialog" aria-label="What Ennam listens for" onKeyDown={(e) => { if (e.key === "Escape") setShowNeeds(false); }}>{needs}</div>}
              </span>
            )}
          </div>
        </div>
        <div className={`ecard${brief ? "" : " empty"}`}>
          {!readOnly && !(usedUp && error) && <DraftsLeft hasDraft={hasDraft} />}
          {!needsFolded && needs}
          {brief && (!readOnly || understanding) && (
            <Understood understanding={understanding} reading={reading} error={readError} title={detail.session.title}
              source={spoken ? "voice" : "text"} files={fileCount} onRead={() => void read()} />
          )}
          {brief && !readOnly && !reading && <ProfileChips profile={profile} onProfile={setProfile} terms={terms} onTerms={setTerms} />}
          {brief && !readOnly && !reading && understanding && (
            <AskList understanding={understanding} answering={answering}
              onVoice={(id) => void recorder.start({ kind: "answer", talkId, questionId: id })} onSave={(answers, skipped) => void saveAnswers(answers, skipped)} />
          )}
          {/* A sample shows what Ennam understood (K2) as it was, read only: duplicate it to change or answer. */}
          {readOnly && understanding && (
            <fieldset className="read-only" disabled aria-describedby="sample-reading"><div className="read-only-in">
              <p className="note" id="sample-reading"><Icon name="info" size="sm" /><span>A sample: this is what Ennam understood from its brief. Duplicate it to change the choices or answer.</span></p>
              <ProfileChips profile={profile} onProfile={setProfile} terms={terms} onTerms={setTerms} />
              <AskList understanding={understanding} answering={null} onVoice={() => undefined} onSave={() => undefined} />
            </div></fieldset>
          )}
          {drafting !== null && (
            <div className="drafting thread">
              {DRAFT_STEPS.slice(0, drafting).map((s) => <div className="part done" key={s}><span className="knot" />{s}</div>)}
              <div className="part now"><span className="knot" /><span className="row muted" style={{ gap: 8 }}><span className="spin" />{DRAFT_STEPS[drafting]}…</span></div>
            </div>
          )}
          {error && (
            <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error}</span>
              {retry && <button type="button" className="btn sm" style={{ marginLeft: "auto", flex: "none" }} onClick={() => void draft()}><Icon name="undo" size="sm" /> Try again</button>}
              {usedUp && <PasteScriptLink />}
            </div>
          )}
        </div>
      </section>
    </div>
    {dock}
    </>
  );
}

const isUsedUp = (e: unknown): boolean => e instanceof ApiClientError && (e.code === "DAILY_LIMIT" || e.code === "FREE_AI_USED_UP");

/** Whether the saved brief was spoken. A typed brief is saved with a recording length of 0; a brief with no
 * length at all (a sample's, or one saved before that) counts as spoken. */
function spokenBrief(detail: SessionDetail): boolean {
  const meta = detail.messages.find((m) => m.kind === "transcript")?.meta_json;
  if (!meta) return true;
  try {
    const length = (JSON.parse(meta) as { duration_ms?: unknown }).duration_ms;
    return length === undefined || Number(length) > 0;
  } catch {
    return true;
  }
}

/** The must-say terms sent with the last draft, kept in the brief's meta (docs/ARCHITECTURE.md §4). */
function savedTerms(detail: SessionDetail): string[] {
  const meta = detail.messages.find((m) => m.kind === "transcript")?.meta_json;
  if (!meta) return [];
  try {
    const terms = (JSON.parse(meta) as { key_terms?: unknown }).key_terms;
    return Array.isArray(terms) ? terms.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}

function BriefBody({ readOnly, answering, saved, onEdit }: {
  readOnly: boolean; answering: boolean; saved: string; onEdit: () => void;
}): React.ReactElement {
  const recorder = useRecorder();
  // A spoken answer to "Ennam asks" shows on its own card, not here.
  const recording = !answering && (recorder.status === "recording" || recorder.status === "paused");

  if (readOnly) {
    return (
      <>
        <div className="bubble you"><span className="lbl">You said · {langLabel(saved)}</span><p>{saved}</p></div>
        <p className="note"><Icon name="info" size="sm" /><span>This sample is read only. Duplicate it to change the brief.</span></p>
      </>
    );
  }
  if (recording) {
    return (
      <>
        <div className="rec">
          <div className="row" style={{ justifyContent: "center" }}>
            <span className="rec-time">{fmt(recorder.elapsedMs / 1000)}</span>
            {recorder.status === "recording"
              ? <button type="button" className="btn sm ghost" onClick={recorder.pause}><Icon name="pause" size="sm" /> Pause</button>
              : <button type="button" className="btn sm ghost" onClick={recorder.resume}><Icon name="play" size="sm" /> Resume</button>}
          </div>
        </div>
        <div className="bubble you">{listening(recorder.status === "paused" ? "Paused" : "Listening")}<p>{recorder.transcript || "Start speaking…"}</p></div>
      </>
    );
  }
  if (recorder.status === "transcribing" && !answering) {
    return <div className="row muted"><span className="spin" /> Turning your voice into text…</div>;
  }
  if (saved) {
    return (
      <>
        {/* Click the brief to type in it; the pencil in its corner does the same from the keyboard. */}
        <div className="bubble you editable" onClick={onEdit} title="Click to edit">
          <span className="lbl">You said · {langLabel(saved)}</span><p>{saved}</p>
          <button type="button" className="icon-btn bubble-edit" aria-label="Edit the text" title="Edit the text" onClick={(e) => { e.stopPropagation(); onEdit(); }}><Icon name="pencil" size="sm" /></button>
        </div>
        {recorder.error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{recorder.error}</span></div>}
      </>
    );
  }
  return (
    <div className="rec">
      <p><strong>Tap the mic below and speak, in any language.</strong></p>
      {recorder.error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{recorder.error}</span></div>}
    </div>
  );
}
