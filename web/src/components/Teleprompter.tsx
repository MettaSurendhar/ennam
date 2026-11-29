import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, Pause, Play, RotateCcw, Volume2, MoreHorizontal, Type, X } from "lucide-react";
import type { Asset, Flow } from "../api/types";
import { api } from "../api/client";
import { parseMarkup, stripMarkupForRender, type MarkupToken } from "../lib/markup";
import { buildTimeline, getWordAtTime, seekSegment } from "../lib/timing";
import { formatDurationMs } from "../lib/duration";

type Props = {
  flow: Flow;
  assets: Asset[];
  assignments: { session_id: string; segment_id: string; asset_id: string }[];
  sessionId: string;
  versionId: string | null;
  readOnly: boolean;
};

function formatTime(ms: number): string {
  return formatDurationMs(ms);
}

function PauseIcon({ kind }: { kind: "short" | "long" }): React.ReactElement {
  return kind === "short"
    ? (
      <svg className="pause-icon pause-icon-short" viewBox="0 0 12 24" aria-hidden="true">
        <path d="M6 7v10" />
      </svg>
    )
    : (
      <svg className="pause-icon pause-icon-long" viewBox="0 0 20 24" aria-hidden="true">
        <path d="M7 6v12M13 6v12" />
      </svg>
    );
}

export default function Teleprompter({ flow, assets, assignments, sessionId, versionId, readOnly }: Props): React.ReactElement {
  const [wpm, setWpm] = useState(130);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const [summary, setSummary] = useState(false);
  const [slideVisible, setSlideVisible] = useState(true);
  const [textSize, setTextSize] = useState(28);
  const [moreOpen, setMoreOpen] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [immersiveRevealed, setImmersiveRevealed] = useState(false);
  const [showLegend, setShowLegend] = useState(() => localStorage.getItem("ennam-rehearse-legend") !== "seen");
  const stageRef = useRef<HTMLDivElement>(null);
  const elapsedRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const activeSpokenSegmentRef = useRef(-1);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  const timeline = useMemo(() => buildTimeline(flow.segments, wpm), [flow.segments, wpm]);

  useEffect(() => {
    elapsedRef.current = elapsedMs;
  }, [elapsedMs]);

  useEffect(() => {
    document.body.classList.toggle("rehearse-immersive", playing);
    let disposed = false;
    const acquire = async () => {
      if (!("wakeLock" in navigator) || !playing) return;
      try {
        wakeLockRef.current = await navigator.wakeLock.request("screen");
      } catch {
        if (!disposed) wakeLockRef.current = null;
      }
    };
    if (playing) void acquire();
    else {
      void wakeLockRef.current?.release();
      wakeLockRef.current = null;
    }
    return () => {
      disposed = true;
      document.body.classList.remove("rehearse-immersive");
    };
  }, [playing]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      setPlaying(true);
      return;
    }
    const timeout = window.setTimeout(() => setCountdown((value) => value === null ? null : value - 1), 700);
    return () => window.clearTimeout(timeout);
  }, [countdown]);

  useEffect(() => {
    if (!playing) {
      lastFrameRef.current = null;
      return;
    }

    let frame = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) lastFrameRef.current = now;
      const delta = now - lastFrameRef.current;
      lastFrameRef.current = now;
      const next = Math.min(timeline.durationMs, elapsedRef.current + delta);
      elapsedRef.current = next;
      setElapsedMs(next);
      if (next >= timeline.durationMs) {
        setPlaying(false);
        setSummary(true);
        window.speechSynthesis?.cancel();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, timeline.durationMs]);

  useEffect(() => {
    if (!readAloud || !playing || !("speechSynthesis" in window)) return;
    const segmentIndex = timeline.segments.findIndex((segment) =>
      elapsedMs >= segment.startMs && elapsedMs < segment.endMs,
    );
    if (segmentIndex >= 0 && segmentIndex !== activeSpokenSegmentRef.current) {
      activeSpokenSegmentRef.current = segmentIndex;
      const text = stripMarkupForRender(flow.segments[segmentIndex]?.text ?? "");
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = Math.min(1.4, Math.max(0.7, wpm / 150));
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }
  }, [elapsedMs, flow.segments, playing, readAloud, timeline.segments, wpm]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.code === "Space") {
        event.preventDefault();
        if (playing) setPlaying(false);
        else startCountdown();
      } else if (event.key === "ArrowLeft") {
        previousSegment();
      } else if (event.key === "ArrowRight") {
        nextSegment();
      } else if (event.key.toLowerCase() === "r") {
        restart();
      } else if (event.key.toLowerCase() === "f") {
        void toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const currentSegmentIndex = timeline.segments.findIndex((segment) =>
    elapsedMs >= segment.startMs && elapsedMs < segment.endMs,
  );
  const segmentIndex = currentSegmentIndex >= 0 ? currentSegmentIndex : 0;
  const currentSegment = flow.segments[segmentIndex];
  const currentWord = getWordAtTime(timeline, elapsedMs);
  const assetId = currentSegment
    ? assignments.find((item) => item.segment_id === currentSegment.id)?.asset_id
    : undefined;
  const asset = assets.find((item) => item.id === assetId);

  const seek = (ms: number) => {
    const next = Math.min(timeline.durationMs, Math.max(0, ms));
    elapsedRef.current = next;
    setElapsedMs(next);
    setSummary(false);
  };

  const previousSegment = () => seekSegmentPosition(segmentIndex - 1);
  const nextSegment = () => seekSegmentPosition(segmentIndex + 1);

  const seekSegmentPosition = (index: number) => {
    seek(seekSegment(timeline, index));
  };

  const restart = () => {
    window.speechSynthesis?.cancel();
    activeSpokenSegmentRef.current = -1;
    seek(0);
    setPlaying(false);
  };

  const startCountdown = () => {
    if (elapsedMs >= timeline.durationMs) seek(0);
    setMoreOpen(false);
    setImmersiveRevealed(false);
    setCountdown(3);
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) await stageRef.current?.requestFullscreen();
    else await document.exitFullscreen();
  };

  const saveRehearsal = async () => {
    if (readOnly || !versionId) return;
    await api.saveRehearsal(sessionId, {
      version_id: versionId,
      wpm,
      duration_ms: Math.round(elapsedMs),
      target_ms: flow.target_seconds ? flow.target_seconds * 1000 : null,
      per_segment: timeline.segments.map((segment) => ({ segment_id: segment.segmentId, ms: Math.round(segment.durationMs) })),
    });
  };

  useEffect(() => {
    if (summary) void saveRehearsal();
  }, [summary]);

  if (summary) {
    const targetMs = flow.target_seconds ? flow.target_seconds * 1000 : null;
    return (
      <div className="rehearsal-summary">
        <p className="eyebrow">{readOnly ? "Rehearsal complete" : "Rehearsal saved"}</p>
        <h2>{formatTime(elapsedMs)} <span>of {targetMs ? formatTime(targetMs) : "no target"}</span></h2>
        <div className="summary-bars">
          {timeline.segments.map((segment) => {
            const flowSegment = flow.segments[segment.segmentIndex];
            const over = targetMs ? elapsedMs > targetMs : false;
            return (
              <div key={segment.segmentId}>
                <span>{flowSegment?.title}</span>
                <div className="summary-bar"><i className={over ? "over" : "on"} style={{ width: `${Math.max(8, segment.durationMs / timeline.durationMs * 100)}%` }} /></div>
                <time>{formatTime(segment.durationMs)}</time>
              </div>
            );
          })}
        </div>
        <div className="summary-actions">
          <button className="primary" type="button" onClick={() => { setSummary(false); restart(); }}>Rehearse again</button>
        </div>
      </div>
    );
  }

  return (
    <div className={`rehearsal-stage ${immersiveRevealed ? "immersive-revealed" : ""}`} ref={stageRef} onClick={() => {
      if (playing) setImmersiveRevealed((value) => !value);
    }}>
      <header className="stage-header">
        <div>
          <strong>{flow.title}</strong>
          <span>{segmentIndex + 1} of {flow.segments.length}</span>
        </div>
        <div className="stage-clock"><span>{formatTime(elapsedMs)}</span><small> / {formatTime(timeline.durationMs)}</small></div>
        <span>{wpm} wpm</span>
      </header>
      <div className={`stage-body ${(!slideVisible || !asset) ? "stage-body-no-slide" : ""}`}>
        {slideVisible && asset && (
          <aside className="stage-slide">
            <img src={api.assetUrl(asset.id)} alt={asset.label ?? asset.filename} />
          </aside>
        )}
        <section className="teleprompter" aria-label="Teleprompter text">
          {currentSegment && renderSegment(currentSegment, currentWord, segmentIndex, (wordSegmentIndex, wordIndex) => {
            const target = timeline.words.find((word) => word.segmentIndex === wordSegmentIndex && word.wordIndex === wordIndex);
            if (target) seek(target.startMs);
          }, textSize)}
          {currentSegment && <p className="stage-cue">Cue: {currentSegment.delivery.cue}</p>}
          {flow.segments[segmentIndex + 1] && <p className="next-preview">Next: {flow.segments[segmentIndex + 1]?.title}</p>}
        </section>
      </div>
      <div className="timeline-ribbon" aria-label="Segment timeline">
        {timeline.segments.map((segment, index) => (
          <button
            type="button"
            key={segment.segmentId}
            className={elapsedMs >= segment.startMs ? (elapsedMs <= (flow.target_seconds ? flow.target_seconds * 1000 : timeline.durationMs) ? "on-time" : "over-time") : ""}
            style={{ flexGrow: Math.max(1, segment.durationMs) }}
            onClick={() => seek(segment.startMs)}
            aria-label={`Seek to ${flow.segments[index]?.title}`}
            title={flow.segments[index]?.title}
          >
            <span>{index + 1}</span>
          </button>
        ))}
        <i className="timeline-position" style={{ left: `${timeline.durationMs ? elapsedMs / timeline.durationMs * 100 : 0}%` }} />
      </div>
      <footer className="stage-controls">
        <button type="button" aria-label="Previous segment" onClick={previousSegment}><ChevronLeft size={18} /></button>
        <button className="primary" type="button" data-tour-target="rehearse-play" aria-label={playing ? "Pause" : "Play"} onClick={() => playing ? setPlaying(false) : startCountdown()}>
          {playing ? <Pause size={18} /> : <Play size={18} />} {playing ? "Pause" : "Play"}
        </button>
        <button type="button" aria-label="Next segment" onClick={nextSegment}><ChevronRight size={18} /></button>
        <button type="button" aria-label="Restart" onClick={restart}><RotateCcw size={18} /></button>
        <label className="wpm-control">Pace
          <input type="range" min="100" max="180" value={wpm} onChange={(event) => setWpm(Number(event.target.value))} />
        </label>
        <button type="button" className={readAloud ? "active" : ""} aria-pressed={readAloud} onClick={() => {
          setReadAloud((value) => !value);
          if (readAloud) window.speechSynthesis?.cancel();
        }}><Volume2 size={18} /> Read aloud</button>
        <button type="button" aria-pressed={slideVisible} onClick={() => setSlideVisible((value) => !value)}>Slides</button>
        <button type="button" aria-label="Fullscreen" onClick={() => void toggleFullscreen()}><Expand size={18} /></button>
        <button type="button" aria-label="More rehearsal options" onClick={() => setMoreOpen(true)}><MoreHorizontal size={18} /> More</button>
      </footer>
      {countdown !== null && <div className="countdown-overlay" role="status" aria-live="assertive">{countdown === 0 ? "Go" : countdown}</div>}
      {showLegend && (
        <div className="rehearse-legend" role="note">
          <span><strong>Bold + green underline:</strong> stress</span>
          <span><em>Wavy underline:</em> slow</span>
          <span><PauseIcon kind="long" /> pause</span>
          <button type="button" aria-label="Dismiss legend" onClick={() => { setShowLegend(false); localStorage.setItem("ennam-rehearse-legend", "seen"); }}><X size={16} /></button>
        </div>
      )}
      {moreOpen && (
        <div className="bottom-sheet-backdrop" role="presentation" onClick={() => setMoreOpen(false)}>
          <section className="bottom-sheet" role="dialog" aria-modal="true" aria-label="Rehearsal options" onClick={(event) => event.stopPropagation()}>
            <label className="more-option">Pace <strong>{wpm} wpm</strong><input type="range" min="100" max="180" value={wpm} onChange={(event) => setWpm(Number(event.target.value))} /></label>
            <button type="button" aria-pressed={readAloud} onClick={() => setReadAloud((value) => !value)}><Volume2 size={18} /> Read aloud: {readAloud ? "On" : "Off"}</button>
            <button type="button" aria-pressed={slideVisible} onClick={() => setSlideVisible((value) => !value)}>Slides: {slideVisible ? "On" : "Off"}</button>
            <div className="text-size-options"><Type size={18} /><span>Text size</span><button type="button" aria-label="Decrease text size" onClick={() => setTextSize((size) => Math.max(22, size - 2))}>Aâˆ’</button><strong>{textSize}px</strong><button type="button" aria-label="Increase text size" onClick={() => setTextSize((size) => Math.min(36, size + 2))}>A+</button></div>
            <button type="button" onClick={() => void toggleFullscreen()}><Expand size={18} /> Fullscreen</button>
          </section>
        </div>
      )}
    </div>
  );
}

function renderSegment(
  segment: import("../api/types").Segment,
  currentWord: import("../lib/timing").WordTiming | undefined,
  segmentIndex: number,
  seekWord: (segmentIndex: number, wordIndex: number) => void,
  textSize: number,
): React.ReactElement {
  const parsed = parseMarkup(segment.text);
  if (!parsed.ok) return <p>{segment.text}</p>;

  let segmentWordIndex = 0;
  const renderWords = (token: MarkupToken, keyPrefix: string) => {
    if (token.type === "text" || token.type === "stress" || token.type === "slow") {
      return token.text.trim().split(/\s+/).filter(Boolean).map((word, index) => {
        const timingIndex = segmentWordIndex++;
        const punctuation = word.match(/[.,!?;:]$/)?.[0] ?? "";
        const baseWord = punctuation ? word.slice(0, -punctuation.length) : word;
        const isCurrent = currentWord?.segmentIndex === segmentIndex && currentWord.wordIndex === timingIndex;
        const isPast = currentWord
          ? currentWord.segmentIndex > segmentIndex || (currentWord.segmentIndex === segmentIndex && currentWord.wordIndex > timingIndex)
          : false;
        const className = [
          isCurrent ? "current-word" : "",
          isPast ? "past-word" : "",
          token.type === "stress" ? "stress-word" : "",
          token.type === "slow" ? "slow-word" : "",
        ].filter(Boolean).join(" ");
        return (
          <React.Fragment key={`${keyPrefix}-${timingIndex}-${index}`}>
            <span
              className="nowrap-word"
              role="button"
              tabIndex={0}
              onClick={(event) => {
                event.stopPropagation();
                seekWord(segmentIndex, timingIndex);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  seekWord(segmentIndex, timingIndex);
                }
              }}
              data-word-index={`${segmentIndex}:${timingIndex}`}
            >
              <span className={className}>{baseWord}</span>{punctuation}
            </span>{" "}
          </React.Fragment>
        );
      });
    }
    if (token.type === "shortPause") return (
      <span className="short-pause" key={keyPrefix} aria-label="short pause">
        <PauseIcon kind="short" />
      </span>
    );
    return (
      <span className="long-pause" key={keyPrefix} aria-label="long pause">
        <PauseIcon kind="long" />
      </span>
    );
  };

  return <h2 className="teleprompter-text" style={{ fontSize: `${textSize}px` }}>{parsed.tokens.map((token, index) => renderWords(token, `token-${index}`))}</h2>;
}
