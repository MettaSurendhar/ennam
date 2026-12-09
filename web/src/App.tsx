import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Mic, Pause, Square, Play, Pencil, X, Undo2 } from "lucide-react";
import { api, ApiClientError } from "./api/client";
import type { Session } from "./api/types";
import { useSessions } from "./store/useSessions";
const Teleprompter = lazy(() => import("./components/Teleprompter"));
import KolamWave from "./components/KolamWave";
import { TOUR_DEMO_ID } from "./lib/demos";
import { useRecorder } from "./store/useRecorder";
import { buildTimeline } from "./lib/timing";
import { formatVersionDuration } from "./lib/duration";
import { applyTheme, getStoredTheme, type ThemeChoice } from "./theme";
import { TopBar } from "./shell/TopBar";
import { Home } from "./shell/Home";
import { TalkHeader } from "./shell/TalkHeader";
import type { Tab } from "./shell/tabs";
import { PrepareLayout } from "./prepare/PrepareLayout";
import { DraftView } from "./draft/DraftView";
import { renderFlowText } from "./draft/flowText";

const DEMO_TOUR_STEPS: { target: string; tab: Tab | null; title: string; description: string }[] = [
  {
    target: "record-talk",
    tab: null,
    title: "Start with a recording",
    description: "Tap the marigold card to continue. The tour opens a saved demo talk instead, so you can follow along without a microphone or an API key.",
  },
  {
    target: "open-flow",
    tab: "Prepare",
    title: "Review the brief",
    description: "This is the demo's saved Tamil/Tanglish brief. Click Open draft to see how Ennam shapes it into a talk.",
  },
  {
    target: "slides-tab",
    tab: "Draft",
    title: "Shape it into a talk",
    description: "The draft has an opening, clear parts, delivery cues and a target time. Click Slides to see the visuals that support it.",
  },
  {
    target: "rehearse-tab",
    tab: "Slides",
    title: "Add visual support",
    description: "Browse the demo slides and the parts they go with. Click Rehearse in the steps when you're ready to practise.",
  },
  {
    target: "rehearse-play",
    tab: "Rehearse",
    title: "Rehearse from start to finish",
    description: "Click Play to follow the words, timing, stress marks and pauses. The tour ends and rehearsal starts.",
  },
];

export default function App(): React.ReactElement {
  const [tab, setTab] = useState<Tab>("Prepare");
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>(() => getStoredTheme());
  const [demoTourStep, setDemoTourStep] = useState<number | null>(null);
  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const {
    sessions, active, loading, error, status,
    loadSessions, openSession, createSession, renameSession,
    deleteSession, duplicateSession, clearStatus,
  } = useSessions();

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemTheme = () => {
      if (getStoredTheme() === "system") applyTheme("system");
    };
    media.addEventListener("change", onSystemTheme);
    return () => media.removeEventListener("change", onSystemTheme);
  }, []);

  const setTheme = (choice: ThemeChoice) => {
    setThemeChoice(choice);
    applyTheme(choice);
  };

  useEffect(() => {
    if (!status) return;
    const timeout = window.setTimeout(clearStatus, 3000);
    return () => window.clearTimeout(timeout);
  }, [status, clearStatus]);

  const openTalk = async (session: Session) => {
    await openSession(session.id);
    setTab("Prepare");
  };

  const goHome = () => useSessions.setState({ active: null });

  const startDemoTour = () => setDemoTourStep(0);

  const moveDemoTour = async (step: number) => {
    const destination = DEMO_TOUR_STEPS[step];
    if (!destination) throw new RangeError("Unknown demo tour step.");

    if (step === 0) {
      goHome();
      setDemoTourStep(step);
      return;
    }

    if (step === 1 && active?.session.id !== TOUR_DEMO_ID) {
      const demo = sessions.find((session) => session.id === TOUR_DEMO_ID);
      if (!demo) {
        setToast({ message: "The demo talk is unavailable. Reload the app to seed it." });
        return;
      }
      await openTalk(demo);
    }

    if (destination.tab) setTab(destination.tab);
    setDemoTourStep(step);
  };

  const handleDemoTourClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (demoTourStep === null) return;
    const clickedElement = event.target instanceof Element ? event.target : null;
    if (clickedElement?.closest(".demo-tour-guide")) return;

    const expectedTarget = DEMO_TOUR_STEPS[demoTourStep]?.target;
    const clickedTarget = clickedElement?.closest<HTMLElement>("[data-tour-target]");
    if (clickedTarget?.dataset.tourTarget === expectedTarget) {
      if (demoTourStep === 0) {
        event.preventDefault();
        event.stopPropagation();
        void moveDemoTour(1);
      } else if (demoTourStep === DEMO_TOUR_STEPS.length - 1) {
        setDemoTourStep(null);
      } else {
        void moveDemoTour(demoTourStep + 1);
      }
      return;
    }

    event.preventDefault();
    event.stopPropagation();
  };

  const newTalk = async () => {
    const session = await createSession();
    await openSession(session.id);
    setTab("Prepare");
  };

  const renameTalk = async (session: Session, title: string) => {
    await renameSession(session.id, title);
  };

  const removeTalk = (session: Session) => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setToast({
      message: `"${session.title}" deleted`,
      undo: () => {
        if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
        setToast(null);
      },
    });
    undoTimerRef.current = window.setTimeout(() => {
      void deleteSession(session.id);
      undoTimerRef.current = null;
      setToast(null);
    }, 5000);
  };

  const duplicateTalk = async (session: Session) => {
    const copy = await duplicateSession(session.id);
    await openTalk(copy);
  };

  const downloadExport = async (format: "md" | "txt" | "json") => {
    if (!active) return;
    const blob = await api.exportTalk(active.session.id, format);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${active.session.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "talk"}.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const tour = demoTourStep !== null && (
    <DemoTourGuide
      step={demoTourStep}
      onBack={() => void moveDemoTour(Math.max(0, demoTourStep - 1))}
      onNext={() => {
        if (demoTourStep === DEMO_TOUR_STEPS.length - 1) setDemoTourStep(null);
        else void moveDemoTour(demoTourStep + 1);
      }}
      onSkip={() => setDemoTourStep(null)}
    />
  );
  const toastView = toast && (
    <div className="toast" role="status" aria-live="polite">
      <span>{toast.message}</span>
      {toast.undo && <button type="button" onClick={toast.undo}><Undo2 size={16} /> Undo</button>}
    </div>
  );
  const topBar = (
    <TopBar
      talkTitle={active?.session.title ?? null}
      isSample={active?.session.is_demo === 1}
      themeChoice={themeChoice}
      setTheme={setTheme}
      onHome={goHome}
      onNewTalk={() => void newTalk()}
    />
  );

  if (!active) {
    return (
      <div className="app-shell" onClickCapture={handleDemoTourClick}>
        {topBar}
        <Home
          sessions={sessions}
          loading={loading}
          error={error}
          onNewTalk={() => void newTalk()}
          onOpen={(session) => void openTalk(session)}
          onTour={startDemoTour}
          onRename={renameTalk}
          onDuplicate={(session) => void duplicateTalk(session)}
          onDelete={removeTalk}
        />
        {toastView}
        {tour}
        <Status status={status} />
      </div>
    );
  }

  const { session, latest_flow, assets, segment_assets } = active;
  const brief = active.messages.find((message) => message.kind === "transcript")?.content ?? null;
  return (
    <div className="app-shell" onClickCapture={handleDemoTourClick}>
      {topBar}
      <main className="session-view">
        <TalkHeader
          key={session.id}
          session={session}
          parts={latest_flow ? latest_flow.flow.segments.length : null}
          tab={tab}
          setTab={setTab}
          onRename={(title) => renameTalk(session, title)}
          onDuplicate={() => void duplicateTalk(session)}
          onExport={(format) => (format === "print" ? window.print() : void downloadExport(format))}
        />
        <section className="active-tab" aria-live="polite">
          {tab === "Prepare" && (
            <PrepareLayout brief={brief} hasDraft={Boolean(latest_flow)} onOpenDraft={() => setTab("Draft")}>
              <ChatTab active={active} setTab={setTab} />
            </PrepareLayout>
          )}
          {tab === "Draft" && latest_flow && <DraftView flow={latest_flow.flow} assets={assets} assignments={segment_assets} sessionId={session.id} readOnly={session.is_demo === 1} onPractise={() => setTab("Rehearse")} />}
          {tab === "Draft" && !latest_flow && <EmptyTab title="No talk yet" copy="Tell Ennam about your talk in Prepare, then draft it." />}
          {tab === "Slides" && <SlidesTab assets={assets} sessionId={session.id} readOnly={session.is_demo === 1} />}
          {tab === "Rehearse" && latest_flow && <RehearseTab flow={latest_flow.flow} assets={assets} assignments={segment_assets} sessionId={session.id} versionId={latest_flow.id} readOnly={session.is_demo === 1} />}
          {tab === "Rehearse" && !latest_flow && <EmptyTab title="Nothing to rehearse" copy="Create a talk before opening the rehearsal stage." />}
        </section>
      </main>
      {latest_flow && (
        <article className="print-cue-card">
          <h1>{latest_flow.flow.title}</h1>
          {latest_flow.flow.segments.map((segment, index) => (
            <section key={segment.id}>
              <h2>{index + 1}. {segment.title}</h2>
              <p>{renderFlowText(segment.text)}</p>
              <p><strong>Cue:</strong> {segment.delivery.cue}</p>
            </section>
          ))}
        </article>
      )}
      {toastView}
      {tour}
      <Status status={status || (loading ? "Loading" : "")} />
    </div>
  );
}

function Status({ status }: { status: string }): React.ReactElement {
  return <div className="aria-status" role="status" aria-live="polite">{status}</div>;
}

function EmptyTab({ title, copy }: { title: string; copy: string }): React.ReactElement {
  return <section className="empty-tab"><h2>{title}</h2><p>{copy}</p></section>;
}

function DemoTourGuide({
  step,
  onBack,
  onNext,
  onSkip,
}: {
  step: number;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
}): React.ReactElement {
  const cardRef = useRef<HTMLElement>(null);
  const [placement, setPlacement] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    cardTop: number;
    cardLeft: number;
  } | null>(null);
  const currentStep = DEMO_TOUR_STEPS[step];
  if (!currentStep) throw new RangeError("Unknown demo tour step.");
  const isLastStep = step === DEMO_TOUR_STEPS.length - 1;

  useLayoutEffect(() => {
    let activeTarget: HTMLElement | null = null;
    const updatePlacement = () => {
      const target = Array.from(document.querySelectorAll<HTMLElement>(
        `[data-tour-target="${currentStep.target}"]`,
      )).find((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.width > 0 && bounds.height > 0 && getComputedStyle(element).visibility !== "hidden";
      });

      if (!target) {
        activeTarget = null;
        setPlacement(null);
        return;
      }

      if (target !== activeTarget) {
        activeTarget = target;
        target.focus({ preventScroll: true });
      }

      const bounds = target.getBoundingClientRect();
      const cardBounds = cardRef.current?.getBoundingClientRect();
      const margin = 16;
      const cardWidth = cardBounds?.width ?? Math.min(440, window.innerWidth - margin * 2);
      const cardHeight = cardBounds?.height ?? 220;
      const cardLeft = Math.min(
        Math.max(margin, bounds.left + bounds.width / 2 - cardWidth / 2),
        window.innerWidth - cardWidth - margin,
      );
      const below = bounds.bottom + 12;
      const cardTop = below + cardHeight <= window.innerHeight - margin
        ? below
        : Math.max(margin, bounds.top - cardHeight - 12);

      setPlacement({
        top: bounds.top,
        left: bounds.left,
        width: bounds.width,
        height: bounds.height,
        cardTop,
        cardLeft,
      });
    };

    updatePlacement();
    const observer = new MutationObserver(updatePlacement);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [currentStep.target]);

  return createPortal(
    <>
      {placement && (
        <div
          className="tour-spotlight"
          aria-hidden="true"
          style={{
            top: placement.top,
            left: placement.left,
            width: placement.width,
            height: placement.height,
          }}
        />
      )}
      <aside
        ref={cardRef}
        className="demo-tour-guide"
        role="region"
        aria-label="Guided demo tour"
        style={placement ? { top: placement.cardTop, left: placement.cardLeft, transform: "none" } : undefined}
      >
        <p className="tour-step-count" aria-live="polite">Step {step + 1} of {DEMO_TOUR_STEPS.length}</p>
        <h2>{currentStep.title}</h2>
        <p>{currentStep.description}</p>
        <div className="tour-actions">
          <button type="button" className="text-button" onClick={onSkip}>Skip tour</button>
          <div className="tour-navigation">
            <button type="button" onClick={onBack} disabled={step === 0}>Back</button>
            <button type="button" className="primary" onClick={onNext}>
              {isLastStep ? "Finish" : "Next"}
            </button>
          </div>
        </div>
      </aside>
    </>,
    document.body,
  );
}

function ChatTab({ active, setTab }: { active: import("./api/types").SessionDetail; setTab: (tab: Tab) => void }): React.ReactElement {
  const transcript = active.messages.find((message) => message.kind === "transcript");
  const recorder = useRecorder();
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [revising, setRevising] = useState(false);
  const [versions, setVersions] = useState<{ id: string; version: number; created_by: string; created_at: string }[]>([]);
  const [targetMinutes, setTargetMinutes] = useState(
    active.session.target_seconds ? active.session.target_seconds / 60 : 3,
  );
  const [savedTranscript, setSavedTranscript] = useState(
    transcript?.content ?? recorder.transcript,
  );
  const [showTranscript, setShowTranscript] = useState(false);
  const [editingTranscript, setEditingTranscript] = useState(!transcript);
  const [recorderSheetOpen, setRecorderSheetOpen] = useState(true);
  const [generationStep, setGenerationStep] = useState<"Reading" | "Writing" | "Marking delivery" | null>(null);
  const [speechSetupError, setSpeechSetupError] = useState(false);
  const readOnly = active.session.is_demo === 1;
  const initialTranscriptRef = useRef(savedTranscript);

  useEffect(() => {
    let activeRequest = true;
    void api.getHealth().then((health) => {
      if (activeRequest) recorder.setGroqAvailable(health.stt.groqConfigured);
    }).catch(() => {
      if (!activeRequest) return;
      recorder.setGroqAvailable(false);
      setSpeechSetupError(true);
    });
    return () => {
      activeRequest = false;
    };
  }, [recorder.setGroqAvailable]);

  useEffect(() => {
    if (!recorder.transcript) setSavedTranscript(transcript?.content ?? "");
  }, [active.session.id, transcript?.content]);

  useEffect(() => {
    if (recorder.transcript) {
      setSavedTranscript(recorder.transcript);
      setEditingTranscript(true);
    }
  }, [recorder.transcript]);

  useEffect(() => {
    if (readOnly || !editingTranscript || savedTranscript.trim() === initialTranscriptRef.current.trim()) return;
    const timeout = window.setTimeout(async () => {
      await api.setTargetSeconds(active.session.id, targetMinutes * 60);
      await api.addMessage(active.session.id, {
        role: "user",
        kind: "transcript",
        content: savedTranscript.trim(),
        meta: { duration_ms: recorder.elapsedMs, lang: recorder.language, autosave: true },
      });
      initialTranscriptRef.current = savedTranscript;
      useSessions.setState({ status: "Saved" });
      await useSessions.getState().openSession(active.session.id);
    }, 700);
    return () => window.clearTimeout(timeout);
  }, [savedTranscript, targetMinutes, editingTranscript, readOnly, active.session.id, recorder.elapsedMs, recorder.language]);

  useEffect(() => {
    if (readOnly) return;
    void api.listVersions(active.session.id).then((rows) => {
      setVersions(rows as { id: string; version: number; created_by: string; created_at: string }[]);
    }).catch(() => setVersions([]));
  }, [active.session.id, active.latest_flow?.id, readOnly]);

  useEffect(() => {
    if (recorder.status !== "recording" && recorder.status !== "paused") return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [recorder.status]);

  const elapsedSeconds = Math.floor(recorder.elapsedMs / 1000);
  const elapsed = `${Math.floor(elapsedSeconds / 60)}:${(elapsedSeconds % 60).toString().padStart(2, "0")}`;

  const saveTranscript = async () => {
    const text = savedTranscript.trim();
    if (!text || readOnly) return;
    await api.setTargetSeconds(active.session.id, targetMinutes * 60);
    await api.addMessage(active.session.id, {
      role: "user",
      kind: "transcript",
      content: text,
      meta: {
        duration_ms: recorder.elapsedMs,
        lang: recorder.language,
      },
    });
    await useSessions.getState().openSession(active.session.id);
    useSessions.setState({ status: "Transcript saved" });
    setEditingTranscript(false);
  };

  const createTalk = async () => {
    const text = savedTranscript.trim();
    if (!text) return;
    setGenerating(true);
    setGenerateError(null);
    setGenerationStep("Reading");
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      setGenerationStep("Writing");
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      setGenerationStep("Marking delivery");
      await api.generateTalk(active.session.id, {
        transcript: text,
        target_seconds: targetMinutes * 60,
      });
      await useSessions.getState().openSession(active.session.id);
      useSessions.setState({ status: "Talk created" });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "KEY_NOT_SET") {
        setGenerateError("No AI key is set, so I can't create the talk. Open the demo talk to see an example, or add your Groq settings to .env and restart the app.");
      } else {
        setGenerateError(error instanceof Error ? error.message : "The talk could not be created.");
      }
    } finally {
      setGenerating(false);
      setGenerationStep(null);
    }
  };

  const submitRevision = async (text = instruction) => {
    const value = text.trim();
    if (!value || readOnly) return;
    setRevising(true);
    setGenerateError(null);
    try {
      await api.reviseTalk(active.session.id, { instruction: value });
      await api.addMessage(active.session.id, {
        role: "user",
        kind: "instruction",
        content: value,
      });
      await useSessions.getState().openSession(active.session.id);
      setInstruction("");
      useSessions.setState({ status: "Talk revised" });
    } catch (error) {
      setGenerateError(error instanceof Error ? error.message : "The talk could not be revised.");
    } finally {
      setRevising(false);
    }
  };

  return (
    <div className="chat-layout">
      {readOnly && (
        <div className="demo-banner" role="note">
          <span>Demo, read only</span>
        </div>
      )}
      <div className="message-timeline">
        {active.messages.length === 0 && <EmptyTab title="No transcript yet" copy="Record or paste an explanation to begin." />}
        {active.messages.map((message) => (
          <article
            className={`message ${message.role === "user" ? "user-message" : "generated-message"}`}
            key={message.id}
          >
            <header className="message-header">
              <strong>{message.role === "user" ? "You" : message.role === "assistant" ? "Ennam" : "System"}</strong>
              <span>{message.kind === "transcript" ? "Spoken or typed" : message.kind}</span>
              <time>{new Date(`${message.created_at.replace(" ", "T")}Z`).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>
            </header>
            {message.kind === "transcript" && (
              <>
                <p className={showTranscript ? "transcript-full" : "transcript-collapsed"}>{message.content}</p>
                {message.content.split(/\s+/).length > 36 && (
                  <button className="text-button" type="button" onClick={() => setShowTranscript((value) => !value)}>
                    {showTranscript ? "Show less" : "Show more"}
                  </button>
                )}
              </>
            )}
            {message.kind === "instruction" && <p><strong>Instruction:</strong> {message.content}</p>}
            {message.kind === "flow" && active.latest_flow && (
              <>
                <strong className="version-title">{active.latest_flow.flow.title}</strong>
                <p>{active.latest_flow.flow.segments.length} parts · {formatVersionDuration(
                  Math.round(buildTimeline(active.latest_flow.flow.segments, 130).durationMs / 1000),
                  active.latest_flow.flow.target_seconds,
                )}</p>
                <div className="version-actions">
                  <button type="button" data-tour-target="open-flow" onClick={() => setTab("Draft")}>Open draft</button>
                  <button className="voice" type="button" onClick={() => setTab("Rehearse")}>Rehearse</button>
                </div>
              </>
            )}
            {message.kind === "rehearsal" && <p>{message.content}</p>}
          </article>
        ))}
      </div>
      {!readOnly && (
        <>
        <button className="recorder-fab" type="button" aria-label="Open recorder" onClick={() => setRecorderSheetOpen(true)}><Mic size={20} /></button>
        <section className={`recorder-editor ${recorderSheetOpen ? "open" : ""}`} aria-label="Transcript recorder">
          <button className="mobile-sheet-close" type="button" aria-label="Close recorder" onClick={() => setRecorderSheetOpen(false)}><X size={18} /></button>
          {recorder.supported ? (
            <>
              <KolamWave level={recorder.level} />
              <div className="recording-status" role="status" aria-live="polite">
                <strong>{recorder.status === "recording" ? "Recording" : recorder.status === "paused" ? "Paused" : recorder.status === "transcribing" ? "Transcribing with Groq" : recorder.status === "stopped" ? "Stopped" : "Ready"}</strong>
                <time className="timer">{elapsed}</time>
              </div>
              {recorder.groqAvailable ? (
                <>
                  <div className="language-toggle" aria-label="Transcription language">
                    <button type="button" className={recorder.language === "ta-IN" ? "active" : ""} aria-pressed={recorder.language === "ta-IN"} disabled={recorder.status === "recording" || recorder.status === "paused" || recorder.status === "transcribing"} onClick={() => recorder.setLanguage("ta-IN")}>தமிழ் / Tanglish</button>
                    <button type="button" className={recorder.language === "en-IN" ? "active" : ""} aria-pressed={recorder.language === "en-IN"} disabled={recorder.status === "recording" || recorder.status === "paused" || recorder.status === "transcribing"} onClick={() => recorder.setLanguage("en-IN")}>English</button>
                  </div>
                  <p className="speech-notice">After Stop, your audio is sent to Groq. Choose Tamil / Tanglish for Tamil-based mixed speech; the transcript may use Tamil script.</p>
                </>
              ) : (
                <>
                  <div className="language-toggle" aria-label="Recognition language">
                    <button type="button" className={recorder.language === "ta-IN" ? "active" : ""} aria-pressed={recorder.language === "ta-IN"} onClick={() => recorder.setLanguage("ta-IN")}>தமிழ்</button>
                    <button type="button" className={recorder.language === "en-IN" ? "active" : ""} aria-pressed={recorder.language === "en-IN"} onClick={() => recorder.setLanguage("en-IN")}>English</button>
                  </div>
                  <p className="speech-notice">Browser speech recognition may send audio to the browser's speech service.</p>
                </>
              )}
              <div className="record-controls">
                {recorder.status !== "recording" && recorder.status !== "paused" && recorder.status !== "transcribing" && (
                  <button className="record-button" type="button" title="Record" aria-label="Record" onClick={() => void recorder.start()}><Mic size={24} /></button>
                )}
                {recorder.status === "recording" && (
                  <button className="record-tool" type="button" title="Pause recording" aria-label="Pause recording" onClick={recorder.pause}><Pause size={20} /></button>
                )}
                {recorder.status === "paused" && (
                  <button className="record-tool" type="button" title="Resume recording" aria-label="Resume recording" onClick={recorder.resume}><Play size={20} /></button>
                )}
                {(recorder.status === "recording" || recorder.status === "paused") && (
                  <button className="record-tool stop" type="button" title="Stop recording" aria-label="Stop recording" onClick={recorder.stop}><Square size={18} /></button>
                )}
              </div>
              {recorder.lowConfidence.length > 0 && (
                <div className="low-confidence" aria-label="Low-confidence words">
                  {recorder.lowConfidence.map((phrase) => <button type="button" key={phrase}>{phrase}</button>)}
                </div>
              )}
            </>
          ) : (
            <p className="speech-notice" role="status">This browser can't record speech. Paste or type your explanation instead, or open the app in Chrome.</p>
          )}
          {speechSetupError && <p className="speech-notice" role="status">Could not check Groq speech setup. Browser speech recognition will be used if available.</p>}
          {recorder.error && <p className="error" role="alert">{recorder.error}</p>}
          {(!transcript || editingTranscript) ? (
            <>
              <label htmlFor="transcript">Transcript</label>
              <textarea
                id="transcript"
                value={savedTranscript}
                onChange={(event) => recorder.setTranscript(event.target.value)}
                placeholder="Type or paste your explanation..."
                rows={7}
              />
            </>
          ) : (
            <button type="button" className="icon-text-button edit-transcript" title="Edit transcript" aria-label="Edit transcript" onClick={() => setEditingTranscript(true)}>
              <Pencil size={18} />
            </button>
          )}
          {generateError && <div className="key-banner" role="alert">{generateError}</div>}
          {generationStep && (
            <div className="generation-progress" role="status" aria-live="polite">
              <span className={generationStep === "Reading" ? "active" : "done"}>1 Reading</span>
              <span className={generationStep === "Writing" ? "active" : generationStep === "Marking delivery" ? "done" : ""}>2 Writing</span>
              <span className={generationStep === "Marking delivery" ? "active" : ""}>3 Marking delivery</span>
            </div>
          )}
          <div className="transcript-actions">
            <div className="target-chips" aria-label="Target time">
              {[1, 1.5, 2, 3, 5].map((minutes) => (
                <button
                  type="button"
                  key={minutes}
                  aria-pressed={targetMinutes === minutes}
                  onClick={() => setTargetMinutes(minutes)}
                >
                  {minutes === 1.5 ? "1:30" : `${minutes} min`}
                </button>
              ))}
            </div>
            <span className="saved-indicator" role="status">{savedTranscript.trim() ? "Saved" : "Not saved"}</span>
            {!active.latest_flow && (
              <button type="button" disabled={!savedTranscript.trim() || generating || recorder.status === "recording" || recorder.status === "paused" || recorder.status === "transcribing"} onClick={() => void createTalk()}>
                {generating ? <><Play size={18} /> Creating</> : generateError ? <><Mic size={18} /> Retry</> : <><Play size={18} /> Draft my talk</>}
              </button>
            )}
          </div>
        </section>
        {active.latest_flow && (
          <section className="revision-panel" aria-label="Revise talk">
            <form
              className="revision-composer"
              onSubmit={(event) => {
                event.preventDefault();
                void submitRevision();
              }}
            >
              <label htmlFor="revision-instruction">Change the talk</label>
              <input
                id="revision-instruction"
                value={instruction}
                onChange={(event) => setInstruction(event.target.value)}
                placeholder="Make the second point simpler..."
              />
              <button className="primary" type="submit" disabled={!instruction.trim() || revising}>
                {revising ? "Revising..." : "Revise"}
              </button>
            </form>
            <button
              type="button"
              onClick={() => void submitRevision(`Fit this talk to ${targetMinutes} minutes`)}
              disabled={revising}
            >
              Fit to {targetMinutes} minutes
            </button>
            {versions.length > 0 && (
              <label className="version-menu">
                <span>Versions</span>
                <select
                  aria-label="Versions"
                  defaultValue=""
                  onChange={(event) => {
                    const version = versions.find((item) => item.id === event.target.value);
                    if (version) void api.restoreVersion(active.session.id, version.version).then(() => useSessions.getState().openSession(active.session.id));
                  }}
                >
                  <option value="" disabled>Choose a version</option>
                  {versions.map((version) => (
                    <option value={version.id} key={version.id}>
                      Version {version.version}, created from {version.created_by}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </section>
        )}
        </>
      )}
    </div>
  );
}

function SlidesTab({ assets, sessionId, readOnly }: {
  assets: import("./api/types").Asset[];
  sessionId: string;
  readOnly: boolean;
}): React.ReactElement {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const uploadFiles = async (files: File[]) => {
    if (readOnly || files.length === 0) return;
    setUploading(true);
    setUploadError(null);
    try {
      let prepared: File[] = [];
      for (const file of files) {
        if (file.type === "application/pdf") {
          const { pdfToPngFiles } = await import("./lib/pdf");
          const pages = await pdfToPngFiles(file);
          prepared = [...prepared, ...pages.map((page) => page.file)];
        } else {
          prepared = [...prepared, file];
        }
      }
      if (assets.length + prepared.length > 30) throw new Error("This session can contain at most 30 assets.");
      await api.uploadAssets(sessionId, prepared);
      await useSessions.getState().openSession(sessionId);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const removeAsset = async (assetId: string) => {
    await api.deleteAsset(assetId);
    await useSessions.getState().openSession(sessionId);
  };

  return (
    <div className="slides-layout">
      <label className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
        event.preventDefault();
        void uploadFiles(Array.from(event.dataTransfer.files));
      }}>
        <input
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation,.pptx"
          multiple
          disabled={readOnly || uploading}
          onChange={(event) => void uploadFiles(Array.from(event.target.files ?? []))}
        />
        <strong><span className="desktop-drop-copy">Drop images or a PDF.</span><span className="mobile-add-copy">Add slides</span></strong>
        <span className="mobile-choose">Choose files</span>
        <p>{uploading ? "Processing and uploading..." : "Add images or a PDF. Exporting your deck as PDF keeps it looking right."}</p>
      </label>
      {uploadError && <p className="error" role="alert">{uploadError}</p>}
      {assets.length > 0 && (
        <p className="slides-help">Slides appear in rehearsal after you assign them to segments in the Draft tab.</p>
      )}
      {assets.length > 0 && (
        <div className="slide-strip">
          {assets.map((asset, position) => (
            <article
              key={asset.id}
              draggable={!readOnly}
              onDragStart={(event) => event.dataTransfer.setData("text/ennam-asset-id", asset.id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                if (readOnly) return;
                const sourceId = event.dataTransfer.getData("text/ennam-asset-id");
                if (!sourceId || sourceId === asset.id) return;
                const reordered = [...assets];
                const sourceIndex = reordered.findIndex((item) => item.id === sourceId);
                if (sourceIndex < 0) return;
                const [moved] = reordered.splice(sourceIndex, 1);
                if (!moved) return;
                reordered.splice(position, 0, moved);
                void api.reorderAssets(sessionId, reordered.map((item, index) => ({ id: item.id, position: index, label: item.label })))
                  .then(() => useSessions.getState().openSession(sessionId));
              }}
            >
              <img src={api.assetUrl(asset.id)} alt={asset.label ?? asset.filename} />
              <strong className="slide-number-label">{position + 1}. {asset.label || `Slide ${position + 1}`}</strong>
              {!readOnly && (
                <>
                  <input
                    defaultValue={asset.label ?? ""}
                    aria-label={`Label for ${asset.filename}`}
                    placeholder="Slide label"
                    onBlur={(event) => {
                      const next = assets.map((item) => item.id === asset.id ? { ...item, label: event.target.value } : item);
                      void api.reorderAssets(sessionId, next.map((item, position) => ({ id: item.id, position, label: item.label })));
                    }}
                  />
                  <button className="danger" type="button" onClick={() => void removeAsset(asset.id)}>Delete</button>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function RehearseTab({
  flow,
  assets,
  assignments,
  sessionId,
  versionId,
  readOnly,
}: {
  flow: import("./api/types").Flow;
  assets: import("./api/types").Asset[];
  assignments: { session_id: string; segment_id: string; asset_id: string }[];
  sessionId: string;
  versionId: string;
  readOnly: boolean;
}): React.ReactElement {
  return (
    <Suspense fallback={<EmptyTab title="Loading rehearsal" copy="Preparing the teleprompter." />}>
      <Teleprompter flow={flow} assets={assets} assignments={assignments} sessionId={sessionId} versionId={versionId} readOnly={readOnly} />
    </Suspense>
  );
}
