import type { Flow } from "../api/types";
import { fmt, lengthFit } from "../talk/model";

// The mock's LengthCard: the estimate at a calm pace against the target, with a target tick.
export function LengthCard({ flow }: { flow: Flow }): React.ReactElement {
  const f = lengthFit(flow);
  const max = Math.max(f.secs, f.target ?? f.secs) * 1.15;
  const label = !f.target ? null : f.fits ? "Fits" : f.off > 0 ? `${Math.round(f.secs - f.target)} s long` : `${Math.round(f.target - f.secs)} s short`;
  return (
    <div className="pcard">
      <div className="pc-h"><span className="eyebrow">Length</span>{label && <span className={`tag ${f.fits ? "ok" : "you"}`}>{label}</span>}</div>
      <div className="len"><b>{fmt(f.secs)}</b><span>{f.target ? `of ${fmt(f.target)} at a calm pace` : "at a calm pace"}</span></div>
      {f.target && (
        <div className="meter" role="img" aria-label={`About ${fmt(f.secs)} against a target of ${fmt(f.target)}`}>
          <i style={{ width: `${Math.round((f.secs / max) * 100)}%` }} />
          <s style={{ left: `${Math.round((f.target / max) * 100)}%` }} title="Target" />
        </div>
      )}
      {f.target && !f.fits && (
        <p className="faint" style={{ fontSize: 14, marginTop: 8 }}>
          About {fmt(f.secs)} at a calm pace, {f.off > 0 ? "longer" : "shorter"} than your {fmt(f.target)} target. Say “make it {f.off > 0 ? "shorter" : "longer"}”.
        </p>
      )}
    </div>
  );
}
