import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Flow } from "../api/types";
import { DEEPGRAM_PRIVACY_LINE, GROQ_PRIVACY_LINE, HYBRID_PRIVACY_LINE, LegendSheet, PRIVACY_LINE } from "../flow/Legend";
import { fmt, keyTermsOf, pad2, segmentsOf } from "../talk/model";
import { Icon } from "../ui/Icon";
import { toast } from "../ui/toasts";
import { StagePainter } from "./paint";
import { fullRuns, useRuns } from "./runs";
import { focusTarget, scoreRun, talkLanguage } from "./score";
import { buildScript } from "./script";
import { isListenSupported, LISTEN_MESSAGES } from "./speech";
import type { ClipStats } from "./groqListener";
import { useEngine } from "./engine";
import { paceShort, plainPace } from "./pace";
import { checkOnDevice, installOnDevice, type OnDevice } from "./onDevice";
import { useListen, type ListenResult, type Mode } from "./useListen";
import { useListeningMark } from "../shell/listening";

const lagLine = (ms: number | null): string => (ms === null ? "–" : `${(ms / 1000).toFixed(1)} s`);
const clipLine = (c: ClipStats | null): string =>
  c ? `groq · clips ${c.clips} · waiting ${c.waiting} · last ${c.lastMs ?? "–"} ms` : "groq";

type Props = { talkId: string; flow: Flow; brief: string | null; focusSegmentId: string | null };

// The rehearsal stage (DESIGN.md §6, REHEARSAL.md §7), built from the mock's Rehearse view.
export function Stage({ talkId, flow, brief, focusSegmentId }: Props): React.ReactElement {
  const navigate = useNavigate();
  const finishRun = useRuns((s) => s.finish);
  const focusIndex = focusSegmentId ? flow.segments.findIndex((s) => s.id === focusSegmentId) : -1;
  const focus = focusIndex >= 0 ? flow.segments[focusIndex]! : null;
  const keyTerms = keyTermsOf(flow);
  const script = useMemo(() => {
    const all = segmentsOf(flow);
    return buildScript(focus ? all.filter((s) => s.id === focus.id) : all, keyTerms);
  }, [flow, focus?.id]);
  const targetSec = focus ? focusTarget(script) : flow.target_seconds ?? focusTarget(script);
  const [mode, setMode] = useState<Mode>(() => (isListenSupported() ? "listen" : "timer"));
  const [reason, setReason] = useState<string | null>(() => (isListenSupported() ? null : LISTEN_MESSAGES.unsupported));
  const [timerResult, setTimerResult] = useState<number | null>(null);
  const [legend, setLegend] = useState(false);
  const stageRef = useRef<HTMLElement>(null);
  const prompterRef = useRef<HTMLDivElement>(null);
  const painterRef = useRef<StagePainter | null>(null);
  const query = new URLSearchParams(window.location.hash.split("?")[1] ?? "");
  const debug = query.get("debug") === "1";
  const [engine, setEngine] = useEngine(query.get("stt"));
  // The ?local=1 trial: the browser's on-device recognition, when it has the language (§7.1).
  // On-device listening is the default where the browser already has the language (§7.1);
  // ?local=1 also lets Start download a language pack, ?local=0 turns it off.
  const local = query.get("local");
  const useLocal = local !== "0";
  const [onDevice, setOnDevice] = useState<OnDevice | null>(null);
  useEffect(() => { if (useLocal) void checkOnDevice().then(setOnDevice); }, [useLocal]);

  useEffect(() => {
    if (stageRef.current && prompterRef.current) painterRef.current = new StagePainter(stageRef.current, prompterRef.current, script);
    return () => { painterRef.current = null; };
  }, [script]);

  const onListened = ({ match, secs, delivery, review, audio }: ListenResult): void => {
    if (match.spoken === 0) {
      toast("Ennam didn't hear any words, so there's nothing to score. Check the microphone and try again.");
      listen.reset();
      return;
    }
    const saved = fullRuns(talkId);
    const previous = focus ? null : saved[saved.length - 1]?.score ?? null;
    const report = plainPace(scoreRun({
      script, states: match.states, spoken: match.spoken, fillers: match.fillers,
      elapsedSec: secs, targetSec: focus ? null : targetSec, keyTerms, focus: Boolean(focus),
      prevScore: previous, lang: talkLanguage(brief),
    }), secs, match.spoken);
    finishRun({ talkId, report, script, delivery, review, audio, focusSegmentId: focus?.id ?? null, focusLabel: focus ? `part ${focusIndex + 1}, ${focus.title}` : "", secs });
    navigate(`/talk/${talkId}/report${debug ? "?debug=1" : ""}`);
  };

  const listen = useListen({
    script,
    mode,
    engine,
    terms: keyTerms,
    localLang: onDevice?.lang ?? null,
    painter: () => painterRef.current,
    onListened,
    onTimed: (secs) => setTimerResult(secs),
    onFallback: (message) => {
      setReason(message);
      // The browser's recogniser failing in hybrid falls back to Deepgram's live streaming; Deepgram or
      // Groq failing falls back to the browser's listening where it can; else, the timer.
      if (engine === "hybrid") setEngine("deepgram");
      else if (engine !== "browser" && isListenSupported()) setEngine("browser");
      else setMode("timer");
    },
  });
  const running = listen.phase === "live" || listen.phase === "paused" || listen.phase === "countdown";
  useListeningMark(listen.phase === "live");
  // The whole stage, controls included, in view while you rehearse.
  const startRun = (): void => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    stageRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
    // A language pack can download only from a click; this run uses the cloud, a later one the device.
    if (local === "1" && onDevice?.status === "downloadable") installOnDevice();
    listen.start();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space" || (event.target as HTMLElement | null)?.closest("input, textarea, select, button")) return;
      event.preventDefault();
      if (listen.phase === "idle") startRun();
      else if (listen.phase === "live") listen.pause();
      else if (listen.phase === "paused") listen.resume();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [listen.phase]);

  const restart = (): void => { setTimerResult(null); listen.reset(); };
  const chooseMode = (next: Mode): void => {
    if (running || next === mode) return;
    if (next === "listen" && !isListenSupported()) { setReason(LISTEN_MESSAGES.unsupported); return; }
    setReason(null);
    setTimerResult(null);
    setMode(next);
  };
  const statusText = mode === "timer" && listen.phase === "idle" ? "Timer" : listen.status;
  const stats = listen.hud;
  const wpmWarn = stats.wpm !== null && paceShort(stats.wpm) !== "Good";
  const m = debug ? listen.peek() : null;

  return (
    <>
      <section className={`stage${listen.phase === "live" ? " live" : ""}`} id="stage" ref={stageRef} aria-label="Rehearsal stage">
        <div className="hud">
          <span className={`status${listen.phase === "live" ? " live" : ""}`} role="status" aria-live="polite"><span className="dot" /><span>{statusText}</span></span>
          <div className="seg" role="group" aria-label="Rehearse with">
            <button type="button" className={mode === "listen" ? "on" : ""} aria-pressed={mode === "listen"} disabled={running} onClick={() => chooseMode("listen")}><Icon name="mic" size="sm" /> Listen</button>
            <button type="button" className={mode === "timer" ? "on" : ""} aria-pressed={mode === "timer"} disabled={running} onClick={() => chooseMode("timer")}><Icon name="clock" size="sm" /> Timer</button>
          </div>
          <div className="stats">
            <div className="stat"><b>{fmt(stats.secs)}</b><span>of {fmt(targetSec)}</span></div>
            <div className={`stat${wpmWarn ? " warn" : ""}`}><b>{stats.wpm === null ? "–" : paceShort(stats.wpm)}</b><span>pace</span></div>
            <div className="stat"><b>{stats.fillers}</b><span>fillers</span></div>
          </div>
        </div>
        <div className="progress" role="progressbar" aria-label="How far through the talk" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} data-progress><i /></div>
        {focus && (
          <div className="sbanner"><Icon name="target" size="sm" /><span>Rehearsing <strong>part {focusIndex + 1}, {focus.title}</strong> only.</span><button type="button" className="btn sm on-stage" onClick={() => navigate(`/talk/${talkId}/rehearse`)}>Whole talk</button></div>
        )}
        {reason && <p className="stage-note" role="note">{reason}</p>}
        {timerResult !== null && (
          <p className="stage-note" role="status">Timer run: {fmt(timerResult)} against {fmt(targetSec)}. Ennam didn't listen, so there's no score. Rehearse with Listen in Chrome or Edge to get one.</p>
        )}
        <div className="prompter" id="tele" ref={prompterRef}>
          {script.segs.map((g) => {
            const segment = flow.segments.find((s) => s.id === g.segmentId);
            const number = flow.segments.findIndex((s) => s.id === g.segmentId) + 1;
            return (
              <div className="tseg" key={g.segmentId}>
                <div className="tseg-h"><span className="pn">{pad2(number)}</span><span>{g.role ?? ""}</span><span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 600 }}>{segment?.title}</span></div>
                <p className="tele">
                  {g.lines.map((line, li) => {
                    const full = g.lines[li + 1]?.gapBefore ?? false;
                    return (
                      <span className={`ln${full ? " brk" : ""}`} data-ln key={li}>
                        {line.words.map((wi, k) => {
                          const w = script.words[wi]!;
                          return <span key={wi}>{k > 0 ? " " : ""}<span className={`w${w.stress ? " st" : ""}${w.slow ? " sl" : ""}`} data-w={wi}>{w.raw}</span></span>;
                        })}
                        {full && <i className="pulli" />}{" "}
                      </span>
                    );
                  })}
                </p>
              </div>
            );
          })}
        </div>
        <p className="heard">{mode === "listen" && listen.heard ? `Heard: ${listen.heard}` : ""}</p>
        <div className="controls">
          <div className="l">
            {listen.phase === "idle"
              ? <button type="button" className="btn sm on-stage" onClick={() => navigate(`/talk/${talkId}/flow`)}><Icon name="back" size="sm" /> Back to Flow</button>
              : <button type="button" className="btn sm on-stage" onClick={restart}><Icon name="rotate" size="sm" /> Restart</button>}
          </div>
          <div className="c">
            {listen.phase === "idle" && <><button type="button" className="round" data-tour-target="rehearse-play" aria-label="Start rehearsal" onClick={startRun}><Icon name="mic" size="lg" /></button><small>Start</small></>}
            {listen.phase === "countdown" && <><button type="button" className="round" aria-label="Starting" disabled><Icon name="mic" size="lg" /></button><small>Get ready</small></>}
            {listen.phase === "live" && <><button type="button" className="round" aria-label="Pause" onClick={listen.pause}><Icon name="pause" size="lg" /></button><small>Pause</small></>}
            {listen.phase === "paused" && <><button type="button" className="round" aria-label="Resume" onClick={listen.resume}><Icon name="play" size="lg" /></button><small>Resume</small></>}
            {listen.phase === "done" && <><button type="button" className="round" aria-label="Rehearse again" onClick={restart}><Icon name="rotate" size="lg" /></button><small>Again</small></>}
          </div>
          <div className="r">
            {(listen.phase === "live" || listen.phase === "paused") && <button type="button" className="btn light" onClick={listen.stop}><Icon name="stop" size="sm" /> {mode === "listen" ? "Stop and score" : "Stop"}</button>}
          </div>
        </div>
        {listen.count && <div className="countdown" role="status" aria-live="assertive">{listen.count}</div>}
        {debug && (
          <div className="debug" aria-hidden="true">
            next “{script.words[m?.pos ?? 0]?.raw ?? "(end)"}” · word {m?.pos ?? 0}/{script.words.length} · unplaced {m?.lost ?? 0} · spoken {m?.spoken ?? 0} · {engine === "groq" ? clipLine(listen.clips()) : engine === "deepgram" ? `deepgram · lag ${lagLine(listen.lag())}` : `${engine} · sessions ${listen.sessions()} · ahead ${listen.lead()}${useLocal ? ` · local ${onDevice?.lang ?? onDevice?.status ?? "checking"}` : " · local off"}`}<br />
            heard: {listen.heard.split(" ").slice(-8).join(" ") || "–"}
          </div>
        )}
      </section>
      <div className={`filler${listen.filler ? " show" : ""}`} aria-hidden="true">{listen.filler}</div>
      <div className="legend-row">
        <span><span className="sw">word</span>Coming up</span>
        <span><span className="sw" style={{ background: "var(--you)", color: "var(--on-you)" }}>word</span>You are here</span>
        <span><span className="sw" style={{ color: "var(--stage-said)" }}>word</span>Said</span>
        <button type="button" className="btn sm ghost" onClick={() => setLegend(true)}><Icon name="info" size="sm" /> More</button>
      </div>
      <p className="note" style={{ marginTop: 10 }}><Icon name="info" size="sm" /><span>{engine === "groq" ? GROQ_PRIVACY_LINE : engine === "deepgram" ? DEEPGRAM_PRIVACY_LINE : engine === "hybrid" ? HYBRID_PRIVACY_LINE : PRIVACY_LINE}</span></p>
      {legend && <LegendSheet onClose={() => setLegend(false)} />}
    </>
  );
}
