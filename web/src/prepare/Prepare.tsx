import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiClientError } from "../api/client";
import type { SessionDetail, Understanding } from "../api/types";
import { talkLanguage } from "../rehearse/score";
import { useRecorder } from "../store/useRecorder";
import { useSessions } from "../store/useSessions";
import { DEFAULT_PROFILE, type TalkProfile } from "../lib/profile";
import { fmt } from "../talk/model";
import { Icon } from "../ui/Icon";
import { Materials } from "./Materials";
import { ProfileChips } from "./ProfileChips";
import { answersForDraft, mergeTerms } from "./understanding";
import { AskList, Understood, type ReadError } from "./Understood";

const DRAFT_STEPS = ["Reading your brief", "Writing for your audience", "Checking every number"];
const EXAMPLE = "Final review ku oru one and half minute talk venum, professors munnadi. Namma QR attendance app pathi…";

const langLabel = (text: string): string => (talkLanguage(text) === "ta" ? "Tamil or Tanglish" : "English");
const listening = (label: string): React.ReactElement => (
  <span className="lbl" style={{ display: "flex", gap: 10, alignItems: "center" }}>{label} <span className="bars" aria-hidden="true"><i /><i /><i /><i /><i /></span></span>
);

// Prepare (from the mock): what you give Ennam on the left, what Ennam needs on the right.
// Once the brief is saved, Ennam reads it (K2): it fills the profile chips, the must-say terms and the title,
// and asks what's missing. The speaker can still change every chip by hand (K3).
export function Prepare({ detail }: { detail: SessionDetail }): React.ReactElement {
  const navigate = useNavigate();
  const recorder = useRecorder();
  const talkId = detail.session.id;
  const readOnly = detail.session.is_demo === 1;
  const saved = detail.messages.find((m) => m.kind === "transcript")?.content ?? "";
  const [mode, setMode] = useState<"speak" | "type">(recorder.supported ? "speak" : "type");
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(saved);
  const [profile, setProfile] = useState<TalkProfile>(() => detail.profile ?? { ...DEFAULT_PROFILE, target_seconds: detail.session.target_seconds ?? 120 });
  const [terms, setTerms] = useState<string[]>(() => {
    const own = savedTerms(detail);
    return own.length ? own : detail.understanding?.key_terms ?? [];
  });
  const [understanding, setUnderstanding] = useState<Understanding | null>(detail.understanding ?? null);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<ReadError | null>(null);
  /** The question being answered by voice: the recording goes to it, not to the brief. */
  const [answering, setAnswering] = useState<string | null>(null);
  const [drafting, setDrafting] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(false);
  const recording = recorder.status === "recording" || recorder.status === "paused";

  useEffect(() => {
    recorder.reset();
    let live = true;
    void api.getHealth().then((h) => { if (live) recorder.setGroqAvailable(h.stt.groqConfigured); }).catch(() => recorder.setGroqAvailable(false));
    return () => { live = false; };
  }, [talkId]);

  useEffect(() => { setText(saved); }, [saved]);
  useEffect(() => { setUnderstanding(detail.understanding ?? null); }, [detail.understanding]);

  // When a recording ends with words, keep them as the brief, or as the answer being given.
  useEffect(() => {
    if (recorder.status !== "stopped" || readOnly) return;
    const said = recorder.transcript.trim();
    if (answering) {
      setAnswering(null);
      if (said && understanding) void saveAnswers({ ...understanding.answers, [answering]: said }, understanding.skipped.filter((id) => id !== answering));
      recorder.reset();
      return;
    }
    if (said) void saveBrief(said);
  }, [recorder.status]);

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
      if (result.title_applied) await useSessions.getState().loadSessions();
    } catch (e) {
      setReadError(e instanceof ApiClientError && e.code === "KEY_NOT_SET"
        ? { message: "No AI key is set, so Ennam can't read the brief. Choose the details below yourself.", retry: false }
        : { message: e instanceof Error ? e.message : "Ennam couldn't read the brief. Try again.", retry: true });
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

  const saveBrief = async (value: string, thenRead = true): Promise<void> => {
    const content = value.trim();
    if (!content || readOnly) return;
    await api.addMessage(talkId, { role: "user", kind: "transcript", content, meta: { language: talkLanguage(content), duration_ms: recorder.elapsedMs } });
    await useSessions.getState().openSession(talkId);
    setEditing(false);
    useSessions.setState({ status: "Brief saved" });
    if (thenRead) void read();
  };

  const draft = async (): Promise<void> => {
    const brief = (editing || mode === "type" ? text : saved).trim();
    if (!brief || readOnly) return;
    setError(null);
    setRetry(false);
    setDrafting(0);
    const ticker = window.setInterval(() => setDrafting((n) => (n === null ? null : Math.min(DRAFT_STEPS.length - 1, n + 1))), 1400);
    try {
      if (brief !== saved) await saveBrief(brief, false);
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
      setRetry(!(e instanceof ApiClientError && e.code === "KEY_NOT_SET"));
      setError(e instanceof ApiClientError && e.code === "KEY_NOT_SET"
        ? "No AI key is set, so Ennam can't draft the talk yet. Add your keys to .env and restart, or open a sample talk to see one."
        : e instanceof Error ? e.message : "The talk could not be drafted. Try again.");
    } finally {
      window.clearInterval(ticker);
      setDrafting(null);
    }
  };

  const brief = saved || (mode === "type" ? text : "");
  const hasDraft = Boolean(detail.latest_flow);

  return (
    <div className="prep">
      <section className="prep-col you">
        <div className="sec-h"><span className="who you"><i />You</span><h2>Your material and your brief</h2></div>
        <Materials talkId={talkId} materials={detail.materials ?? []} readOnly={readOnly} />
        <div className="block">
          <div className="block-h">
            <h3>Tell Ennam about the talk</h3>
            {!readOnly && (
              <div className="seg" role="group" aria-label="Input">
                <button type="button" className={mode === "speak" ? "on" : ""} aria-pressed={mode === "speak"} disabled={!recorder.supported || recording} onClick={() => setMode("speak")}><Icon name="mic" size="sm" /> Speak</button>
                <button type="button" className={mode === "type" ? "on" : ""} aria-pressed={mode === "type"} disabled={recording} onClick={() => { setMode("type"); if (saved) setEditing(true); }}><Icon name="type" size="sm" /> Type</button>
              </div>
            )}
          </div>
          <BriefBody
            readOnly={readOnly} mode={mode} answering={answering !== null} saved={saved} text={text} setText={setText}
            editing={editing} setEditing={setEditing} onSave={() => void saveBrief(text)}
          />
          {!recorder.supported && !readOnly && <p className="note"><Icon name="info" size="sm" /><span>This browser can't record speech. Type your brief, or open Ennam in Chrome or Edge.</span></p>}
        </div>
      </section>

      <section className="prep-col" id="understood">
        <div className="sec-h"><span className="who ennam"><i />Ennam</span><h2>What Ennam needs</h2></div>
        <div className={`ecard${brief ? "" : " empty"}`}>
          <p style={{ fontSize: 17, color: "var(--ink)" }}>Ennam listens for four things. Say them in any order, in any language.</p>
          <ul className="hints"><li>What the talk is for</li><li>Who will listen</li><li>How long it should be</li><li>Anything it must include</li></ul>
          {!brief && <p className="example">“{EXAMPLE}”</p>}
          {brief && !readOnly && (
            <Understood understanding={understanding} reading={reading} error={readError} title={detail.session.title}
              source={mode === "type" ? "text" : "voice"}
              files={detail.materials?.length ?? 0} onRead={() => void read()}
              onUseTitle={(title) => void useSessions.getState().renameSession(talkId, title)} />
          )}
          {brief && !readOnly && !reading && <ProfileChips profile={profile} onProfile={setProfile} terms={terms} onTerms={setTerms} />}
          {brief && !readOnly && !reading && understanding && (
            <AskList understanding={understanding} answering={answering}
              onVoice={(id) => { setAnswering(id); void recorder.start(); }} onSave={(answers, skipped) => void saveAnswers(answers, skipped)} />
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
            </div>
          )}
          <div className="cta-row">
            {hasDraft && <button type="button" className={`btn${readOnly ? " primary lg" : ""}`} onClick={() => navigate(`/talk/${talkId}/draft`)}><Icon name="file" size="sm" /> See the draft</button>}
            {!readOnly && (
              <button type="button" className="btn primary lg" disabled={!brief.trim() || drafting !== null || recording || reading} onClick={() => void draft()}>
                {drafting !== null ? <><span className="spin" /> Drafting…</> : <><Icon name="wand" /> {hasDraft ? "Draft it again" : "Draft my talk"}</>}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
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

function BriefBody({ readOnly, mode, answering, saved, text, setText, editing, setEditing, onSave }: {
  readOnly: boolean; mode: "speak" | "type"; answering: boolean; saved: string; text: string; setText: (v: string) => void;
  editing: boolean; setEditing: (v: boolean) => void; onSave: () => void;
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
          <button type="button" className="mic on" aria-label="Stop recording" onClick={recorder.stop}><Icon name="stop" size="lg" /></button>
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
  if ((mode === "type" && !saved) || editing) {
    return (
      <>
        <textarea aria-label="Your brief" placeholder="Type in any language. You can also dictate here with Wispr Flow." value={text} onChange={(e) => setText(e.target.value)} />
        <div className="row" style={{ justifyContent: "flex-end" }}>
          {editing && <button type="button" className="btn sm ghost" onClick={() => { setText(saved); setEditing(false); }}>Cancel</button>}
          <button type="button" className="btn primary" disabled={!text.trim() || text.trim() === saved.trim()} onClick={onSave}>Save brief</button>
        </div>
      </>
    );
  }
  if (saved) {
    return (
      <>
        <div className="bubble you"><span className="lbl">You said · {langLabel(saved)}</span><p>{saved}</p></div>
        <div className="row">
          <button type="button" className="btn sm" onClick={() => void recorder.start()}><Icon name="mic" size="sm" /> Say it again</button>
          <button type="button" className="btn sm ghost" onClick={() => setEditing(true)}><Icon name="pencil" size="sm" /> Edit the text</button>
        </div>
        {recorder.error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{recorder.error}</span></div>}
      </>
    );
  }
  return (
    <div className="rec">
      <button type="button" className="mic" aria-label="Start speaking" onClick={() => void recorder.start()}><Icon name="mic" size="lg" /></button>
      <p><strong>Tap and speak, in any language</strong></p>
      <p className="hint">Say what the talk is for, who will listen, how long it is, and anything it must include.</p>
      <div className="langs">
        <div className="seg" role="group" aria-label="You'll speak in">
          <button type="button" className={recorder.language === "ta-IN" ? "on" : ""} aria-pressed={recorder.language === "ta-IN"} onClick={() => recorder.setLanguage("ta-IN")}>Tamil or Tanglish</button>
          <button type="button" className={recorder.language === "en-IN" ? "on" : ""} aria-pressed={recorder.language === "en-IN"} onClick={() => recorder.setLanguage("en-IN")}>English</button>
        </div>
      </div>
      <p className="faint" style={{ fontSize: 13 }}>{recorder.groqAvailable ? "After you stop, the audio goes to Groq to be written down." : "Your browser's speech service writes it down as you speak."}</p>
      {recorder.error && <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{recorder.error}</span></div>}
    </div>
  );
}
