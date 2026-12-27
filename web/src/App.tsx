import { useEffect, useMemo, useRef, useState } from "react";
import { DemoPlayer, startDemo } from "./demo/DemoPlayer";
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { Session, SessionDetail } from "./api/types";
import { Draft } from "./draft/Draft";
import { Flow } from "./flow/Flow";
import { Prepare } from "./prepare/Prepare";
import { ScriptPage } from "./prepare/ScriptPage";
import { Report } from "./rehearse/Report";
import { hasSavedReport, loadTalkRuns, useRuns } from "./rehearse/runs";
import { Stage } from "./rehearse/Stage";
import { Header } from "./shell/Header";
import { Home } from "./shell/Home";
import { useListeningMark } from "./shell/listening";
import { rememberStep, visitStep } from "./shell/progress";
import { TalkHead } from "./shell/TalkHead";
import { Tour, TOUR_STEPS } from "./shell/Tour";
import { Files } from "./slides/Files";
import { useServer, wakeServer } from "./shell/server";
import { DeviceLinkPage } from "./shell/DeviceLink";
import { useRecorder } from "./store/useRecorder";
import { useSessions } from "./store/useSessions";
import { useUsage } from "./store/useUsage";
import type { Step } from "./talk/model";
import { applyTheme, getStoredTheme, type ThemeChoice } from "./theme";
import { Icon } from "./ui/Icon";
import { countVisit } from "./usage/countVisit";
import { InAppNotice } from "./shell/InAppNotice";
import { OwnTalk } from "./prepare/OwnTalk";
import { UsagePage } from "./usage/UsagePage";
import { toast, Toasts } from "./ui/toasts";

const STEP_IDS: Step[] = ["prepare", "draft", "flow", "rehearse", "report", "slides"];

export default function App(): React.ReactElement {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}

function Shell(): React.ReactElement {
  const navigate = useNavigate();
  const location = useLocation();
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>(() => getStoredTheme());
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const deleting = useRef<Map<string, number>>(new Map());
  const { sessions, active, loading, error, status, loadSessions, createSession, renameSession, deleteSession, duplicateSession, clearStatus } = useSessions();
  const inTalk = location.pathname.startsWith("/talk/");
  useListeningMark(useRecorder((s) => s.status === "recording"));

  const server = useServer();

  useEffect(() => { void wakeServer().then(() => { void loadSessions(); void useUsage.getState().load(); }); }, [loadSessions]);
  useEffect(() => countVisit(), []);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => { if (getStoredTheme() === "system") applyTheme("system"); };
    media.addEventListener("change", onSystem);
    return () => media.removeEventListener("change", onSystem);
  }, []);

  const setTheme = (choice: ThemeChoice) => { setThemeChoice(choice); applyTheme(choice); };
  const open = (session: Session, step: Step = "prepare") => navigate(`/talk/${session.id}/${step}`);
  /** Starting a talk needs the server; while it wakes, say so instead of seeming stuck. */
  const asleep = (): boolean => {
    if (useServer.getState().awake) return false;
    toast("Ennam's server is waking up. Try again in a minute, or watch the demo meanwhile.", undefined, 6000);
    return true;
  };
  const newTalk = async () => { if (asleep()) return; const s = await createSession(); open(s); };
  /** "Type instead" on Home: a new talk whose Prepare opens ready to type. */
  const typeTalk = async () => { if (asleep()) return; const s = await createSession(); navigate(`/talk/${s.id}/prepare?type=1`); };
  const duplicate = async (session: Session) => { const copy = await duplicateSession(session.id); open(copy, "draft"); };
  const rename = async (session: Session, title: string) => { await renameSession(session.id, title); };
  const remove = (session: Session) => {
    setHidden((ids) => [...ids, session.id]);
    const timer = window.setTimeout(() => { deleting.current.delete(session.id); void deleteSession(session.id); }, 5000);
    deleting.current.set(session.id, timer);
    toast(`“${session.title}” deleted.`, {
      label: "Undo",
      run: () => {
        window.clearTimeout(deleting.current.get(session.id));
        deleting.current.delete(session.id);
        setHidden((ids) => ids.filter((x) => x !== session.id));
      },
    }, 5000);
  };

  const moveTour = (step: number) => {
    const next = TOUR_STEPS[step];
    if (!next) { setTourStep(null); return; }
    navigate(next.path);
    setTourStep(step);
  };
  // While the tour runs, only the spotlighted control works; clicking it moves the tour on.
  const onTourClick = (event: React.MouseEvent) => {
    if (tourStep === null) return;
    const el = event.target instanceof Element ? event.target : null;
    if (el?.closest(".tour")) return;
    const hit = el?.closest<HTMLElement>("[data-tour-target]");
    if (hit?.dataset.tourTarget === TOUR_STEPS[tourStep]?.target) {
      if (tourStep === 0) { event.preventDefault(); event.stopPropagation(); moveTour(1); }
      else if (tourStep === TOUR_STEPS.length - 1) setTourStep(null);
      else setTourStep(tourStep + 1);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const talk = inTalk ? active : null;
  return (
    <div onClickCapture={onTourClick}>
      <Header talkTitle={talk?.session.title ?? null} isSample={talk?.session.is_demo === 1} themeChoice={themeChoice} setTheme={setTheme} onNewTalk={() => void newTalk()} onTour={() => moveTour(0)}
        onRename={talk && talk.session.is_demo !== 1 ? (title) => renameSession(talk.session.id, title) : undefined} />
      <main className="page" id="main">
        <InAppNotice hasOwnTalks={sessions.some((s) => s.is_demo === 0)} />
        {!server.awake && server.slow && (
          <div className="alert info waking" role="status"><span className="spin" />
            <span>Ennam's server is waking up. It takes about a minute. The demo plays right away, and you can paste your script meanwhile.</span></div>
        )}
        <Routes>
          <Route path="/" element={
            <Home sessions={sessions.filter((s) => !hidden.includes(s.id))} loading={loading} error={error}
              onNewTalk={() => void newTalk()} onTypeTalk={() => void typeTalk()} onPasteScript={() => navigate("/script")} onOwnTalk={(goal) => navigate(`/own?then=${goal}`)} onWatchDemo={() => void startDemo(navigate)} onOpen={(s) => open(s)}
              onRename={rename} onDuplicate={(s) => void duplicate(s)} onDelete={remove} />
          } />
          <Route path="/talk/:id/:step" element={<TalkPage onDuplicate={(s) => void duplicate(s)} />} />
          <Route path="/script" element={<ScriptPage />} />
          <Route path="/own" element={<OwnTalk />} />
          <Route path="/usage" element={<UsagePage />} />
          <Route path="/link/:key" element={<DeviceLinkPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Toasts status={status} clearStatus={clearStatus} />
      <DemoPlayer />
      {tourStep !== null && (
        <Tour step={tourStep} onBack={() => moveTour(Math.max(0, tourStep - 1))} onSkip={() => setTourStep(null)}
          onNext={() => (tourStep === TOUR_STEPS.length - 1 ? setTourStep(null) : moveTour(tourStep + 1))} />
      )}
    </div>
  );
}

function TalkPage({ onDuplicate }: { onDuplicate: (session: Session) => void }): React.ReactElement {
  const { id = "", step: rawStep = "prepare" } = useParams();
  const [search] = useSearchParams();
  const { active, error, openSession } = useSessions();
  const awake = useServer((s) => s.awake);
  // A run in memory, or a report saved on the server (opened again here, or on another device).
  const hasRun = useRuns((s) => Boolean(s.last[id])) || (active?.session.id === id && hasSavedReport(active));
  const step = (STEP_IDS as string[]).includes(rawStep) ? (rawStep as Step) : null;

  useEffect(() => { if (active?.session.id !== id) void openSession(id); }, [id, awake]);
  useEffect(() => { if (step && active?.session.id === id) { rememberStep(id, step); visitStep(id, step); } }, [id, step, active?.session.id]);

  if (!step) return <Navigate to={`/talk/${id}/prepare`} replace />;
  if (active?.session.id !== id) {
    return error
      ? <div className="alert" role="alert"><Icon name="info" size="sm" /><span>{error} <a href="#/">Back to all talks</a></span></div>
      : <div style={{ display: "grid", gap: 12, maxWidth: 520 }} aria-label="Opening the talk"><div className="skel" style={{ width: "60%" }} /><div className="skel" /><div className="skel" style={{ width: "80%" }} /></div>;
  }
  const needsDraft = step === "draft" || step === "flow" || step === "rehearse";
  if (needsDraft && !active.latest_flow) return <Navigate to={`/talk/${id}/prepare`} replace />;
  if (step === "report" && !hasRun) return <Navigate to={`/talk/${id}/${active.latest_flow ? "rehearse" : "prepare"}`} replace />;

  return (
    <>
      <TalkHead detail={active} step={step} hasRun={hasRun} onDuplicate={() => onDuplicate(active.session)} />
      <StepView detail={active} step={step} part={search.get("part")} onDuplicate={() => onDuplicate(active.session)} />
    </>
  );
}

function StepView({ detail, step, part, onDuplicate }: { detail: SessionDetail; step: Step; part: string | null; onDuplicate: () => void }): React.ReactElement {
  // The talk's saved runs, before Rehearse or Report reads them (K5).
  useMemo(() => loadTalkRuns(detail), [detail]);
  const flow = detail.latest_flow;
  const brief = detail.messages.find((m) => m.kind === "transcript")?.content ?? null;
  if (step === "prepare") return <Prepare key={detail.session.id} detail={detail} />;
  if (step === "slides") return <Files detail={detail} />;
  if (!flow) return <></>;
  if (step === "draft") return <Draft detail={{ ...detail, latest_flow: flow }} onDuplicate={onDuplicate} />;
  if (step === "flow") return <Flow talkId={detail.session.id} flow={flow.flow} />;
  if (step === "rehearse") return <Stage key={`${detail.session.id}-${part ?? "all"}`} talkId={detail.session.id} flow={flow.flow} brief={brief} focusSegmentId={part} />;
  return <Report talkId={detail.session.id} title={detail.session.title} flow={flow.flow} />;
}
