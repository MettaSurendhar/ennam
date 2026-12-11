// One voice of a line as a string (REHEARSAL.md §8.2): the play button on the left; on the right,
// a line that swings wider where the voice is louder and lies flat in silence. Boxes mark words and
// pauses: red on yours where it went wrong, indigo on the model's where it shows how. While the clip
// plays, the string fills in up to a playhead.
import { useId } from "react";
import { Icon } from "../ui/Icon";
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
  return (
    <div className={`vl ${tone}`}>
      <button type="button" className={`btn sm${tone === "model" ? " voice" : ""}`} aria-pressed={playing} onClick={onPlay}
        aria-label={playing ? "Stop" : undefined} title={playing ? "Stop" : undefined}>
        <Icon name={playing ? "pause" : tone === "model" ? "volume" : "play"} size="sm" />{playing ? null : who === "Yours" ? " Play yours" : " Play a model"}
      </button>
      {bars ? (
        <div className="vl-body">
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
          <div className="vl-labels">
            {labels.map((l) => <span key={`${l.from}`} className={l.strong ? "strong" : undefined} style={{ left: `${((l.from + l.to) / 2) * 100}%` }}>{l.text}</span>)}
            {boxes.map((b) => <span key={`b${b.from}`} className="vl-tag" style={{ left: `${b.from * 100}%` }}>{b.label}</span>)}
          </div>
        </div>
      ) : <p className="vl-empty">{empty}</p>}
    </div>
  );
}
