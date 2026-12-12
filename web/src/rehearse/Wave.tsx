// One voice of a line as a string (REHEARSAL.md §8.2): the play button on the left; on the right,
// a line that swings wider where the voice is louder and lies flat in silence. Boxes mark words and
// pauses: red on yours where it went wrong, indigo on the model's where it shows how. While the clip
// plays, the string fills in up to a playhead. A long line is wider than the card and scrolls
// sideways, following the playhead, so its words never sit on top of each other.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon } from "../ui/Icon";
import { layoutLabels, ROW_PX } from "./labelLayout";
import { stringPath } from "./waveform";

/** Spans are fractions of the row's width, 0 to 1. */
export type Box = { from: number; to: number; label: string };
export type Label = { from: number; to: number; text: string; strong: boolean };

export function StringRow({ who, tone, playing, onPlay, bars, boxes, labels, progress, empty }: {
  who: "Yours" | "Model";
  /** "you": your voice (red boxes); "model": how it should go (indigo boxes). */
  tone: "you" | "model";
  playing: boolean;
  onPlay: () => void;
  bars: number[] | null;
  boxes: Box[];
  labels: Label[];
  progress: number | null;
  /** Shown in place of the string when there isn't one yet. */
  empty: string;
}): React.ReactElement {
  const W = 600;
  const H = 60;
  const at = progress === null ? null : progress * W;
  const id = useId().replace(/:/g, "");
  const scroller = useRef<HTMLDivElement>(null);
  const room = useRoom(scroller);
  const layout = useMemo(() => layoutLabels(labels, boxes, room), [labels, boxes, room]);
  const scrolls = layout.width > room + 1;
  useFollow(scroller, progress);
  return (
    <div className={`vl ${tone}`}>
      <button type="button" className={`btn sm${tone === "model" ? " voice" : ""}`} aria-pressed={playing} onClick={onPlay}
        aria-label={playing ? "Stop" : undefined} title={playing ? "Stop" : undefined}>
        <Icon name={playing ? "pause" : tone === "model" ? "volume" : "play"} size="sm" />{playing ? null : who === "Yours" ? " Play yours" : " Play a model"}
      </button>
      {bars ? (
        <div className="vl-scroll" ref={scroller} tabIndex={scrolls ? 0 : undefined} role={scrolls ? "group" : undefined}
          aria-label={scrolls ? `${who === "Yours" ? "Your" : "The model's"} line, scroll sideways` : undefined}>
        <div className="vl-body" style={{ width: `max(100%, ${layout.width}px)` }}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            {boxes.map((b) => <rect key={`${b.from}`} className="vl-box" x={b.from * W} y={1} width={Math.max(4, (b.to - b.from) * W)} height={H - 2} rx={6} />)}
            <path className="vl-line" d={stringPath(bars, W, H)} />
            {at !== null && (
              <>
                <clipPath id={id}><rect x={0} y={0} width={at} height={H} /></clipPath>
                <path className="vl-line played" d={stringPath(bars, W, H)} clipPath={`url(#${id})`} />
                <line className="vl-head" x1={at} x2={at} y1={0} y2={H} />
              </>
            )}
          </svg>
          <div className="vl-labels" style={{ height: (layout.labelRowCount + layout.tagRowCount) * ROW_PX + 4 }}>
            {labels.map((l, i) => <span key={`${l.from}`} className={l.strong ? "strong" : undefined}
              style={{ left: `${((l.from + l.to) / 2) * 100}%`, top: (layout.labelRows[i] ?? 0) * ROW_PX + 2 }}>{l.text}</span>)}
            {boxes.map((b, i) => <span key={`b${b.from}`} className="vl-tag"
              style={{ left: `${b.from * 100}%`, top: (layout.labelRowCount + (layout.tagRows[i] ?? 0)) * ROW_PX + 2 }}>{b.label}</span>)}
          </div>
        </div>
        </div>
      ) : <p className="vl-empty">{empty}</p>}
    </div>
  );
}

/** The px the row has for its string (inside the scroller's padding), kept up to date as the window resizes. */
function useRoom(ref: React.RefObject<HTMLDivElement>): number {
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => {
      const style = getComputedStyle(el);
      setRoom(Math.floor(el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return room;
}

/** While a clip plays, keep its playhead in view, a third of the way in. */
function useFollow(ref: React.RefObject<HTMLDivElement>, progress: number | null): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || progress === null || el.scrollWidth <= el.clientWidth) return;
    const head = progress * el.scrollWidth;
    if (head < el.scrollLeft + el.clientWidth * 0.15 || head > el.scrollLeft + el.clientWidth * 0.85) el.scrollLeft = head - el.clientWidth / 3;
  }, [ref, progress]);
}
