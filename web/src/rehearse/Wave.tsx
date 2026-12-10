// A voice-note wave for one line (REHEARSAL.md §8.2). Bars show how loud the voice was; bold words
// are shaded (red when they didn't stand out); the pause at a dot is shown as the gap it should be;
// a playhead moves across while the clip plays.

/** Spans are fractions of the wave's width, 0 to 1. */
export type WaveWord = { from: number; to: number; text: string; stress: "held" | "missed" | null };
export type WavePause = { from: number; to: number; held: boolean; text: string };

export function Wave({ who, bars, words, pause, progress }: {
  who: string;
  bars: number[];
  words: WaveWord[];
  pause: WavePause | null;
  progress: number | null;
}): React.ReactElement {
  const W = 600;
  const H = 56;
  const step = W / bars.length;
  const at = progress === null ? -1 : progress * W;
  return (
    <div className="wave">
      <span className="wave-who">{who}</span>
      <div className="wave-body">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          {words.filter((w) => w.stress).map((w) => (
            <rect key={`s${w.from}`} className={`wave-band ${w.stress}`} x={w.from * W} y={0} width={Math.max(2, (w.to - w.from) * W)} height={H} rx={4} />
          ))}
          {pause && <rect className={`wave-gap ${pause.held ? "held" : "missed"}`} x={pause.from * W} y={0} width={Math.max(3, (pause.to - pause.from) * W)} height={H} rx={4} />}
          {bars.map((h, k) => {
            const bh = Math.max(2, h * (H - 6));
            return <rect key={k} className={`wave-bar${k * step < at ? " played" : ""}`} x={k * step + step * 0.2} y={(H - bh) / 2} width={step * 0.6} height={bh} rx={step * 0.3} />;
          })}
          {progress !== null && <line className="wave-head" x1={at} x2={at} y1={0} y2={H} />}
        </svg>
        {words.length > 0 && (
          <div className="wave-words">
            {words.map((w) => (
              <span key={w.from} className={w.stress ?? undefined} style={{ left: `${((w.from + w.to) / 2) * 100}%` }}>{w.text}</span>
            ))}
            {pause && <span className={`wave-pause ${pause.held ? "held" : "missed"}`} style={{ left: `${pause.from * 100}%` }}>{pause.text}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
