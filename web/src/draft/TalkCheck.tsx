import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { api } from "../api/client";
import type { Flow } from "../api/types";
import { formatDurationSeconds } from "../lib/duration";

type Version = { id: string; version: number; created_by: string };

const CREATED_BY: Record<string, string> = { llm: "Drafted by Ennam", user: "Edited by you", restore: "Restored", demo: "Sample draft" };

export function lengthFit(estimate: number, target: number | null): "Fits" | "Long" | "Short" | null {
  if (!target) return null;
  const off = (estimate - target) / target;
  return off > 0.15 ? "Long" : off < -0.15 ? "Short" : "Fits";
}

// The "Talk check" column beside the draft (DESIGN.md §9). Must-say ticks arrive with the draft checks in K3.
export function TalkCheck({
  flow,
  estimateSeconds,
  sessionId,
  readOnly,
  onQuestion,
  onPractise,
}: {
  flow: Flow;
  estimateSeconds: number;
  sessionId: string;
  readOnly: boolean;
  onQuestion: (question: string) => void;
  onPractise: () => void;
}): React.ReactElement {
  const [versions, setVersions] = useState<Version[]>([]);
  const target = flow.target_seconds;
  const fit = lengthFit(estimateSeconds, target);
  const scale = target ? target * 1.15 : estimateSeconds;
  const terms = flow.key_terms ?? [...new Set(flow.segments.flatMap((segment) => segment.key_terms ?? []))];
  const partNumber = (segmentId: string) => flow.segments.findIndex((segment) => segment.id === segmentId) + 1;
  const toConfirm = flow.questions.length + flow.flags.length;

  useEffect(() => {
    if (readOnly) return;
    let current = true;
    void api.listVersions(sessionId).then((rows) => { if (current) setVersions((rows as Version[]).slice(0, 5)); }).catch(() => setVersions([]));
    return () => { current = false; };
  }, [sessionId, readOnly, flow]);

  return (
    <aside className="talk-check" aria-label="Talk check">
      <section className="card check-card">
        <div className="check-head"><h3>Length</h3>{fit && <span className={`tag ${fit === "Fits" ? "ennam" : "miss"}`}>{fit}</span>}</div>
        <p className="length-figure"><strong>{formatDurationSeconds(estimateSeconds)}</strong> {target ? `of ${formatDurationSeconds(target)} at a calm pace` : "at a calm pace"}</p>
        {target && (
          <div className="meter" role="img" aria-label={`About ${formatDurationSeconds(estimateSeconds)} against a target of ${formatDurationSeconds(target)}`}>
            <i style={{ width: `${Math.min(100, (estimateSeconds / scale) * 100)}%` }} />
            <b style={{ left: `${(target / scale) * 100}%` }} />
          </div>
        )}
      </section>

      {terms.length > 0 && (
        <section className="card check-card">
          <div className="check-head"><h3>Must-say terms</h3><span>{terms.length}</span></div>
          <ul className="term-list">{terms.map((term) => <li key={term}>{term}</li>)}</ul>
        </section>
      )}

      {toConfirm > 0 && (
        <section className="card check-card">
          <div className="check-head"><h3>To confirm</h3><span>{toConfirm}</span></div>
          <ul className="confirm-list">
            {flow.flags.map((flag) => (
              <li key={`${flag.segment_id}-${flag.note}`}><span>Part {partNumber(flag.segment_id)}</span>{flag.note}</li>
            ))}
            {flow.questions.map((question) => (
              <li key={question}><button type="button" className="text-button" onClick={() => onQuestion(question)}>{question}</button></li>
            ))}
          </ul>
        </section>
      )}

      {versions.length > 0 && (
        <section className="card check-card">
          <div className="check-head"><h3>Changes</h3></div>
          <ul className="change-list">
            {versions.map((version) => <li key={version.id}>Version {version.version} · {CREATED_BY[version.created_by] ?? version.created_by}</li>)}
          </ul>
        </section>
      )}

      <button className="primary practise-button" type="button" onClick={onPractise}><Check size={18} /> Looks good. Practise it</button>
    </aside>
  );
}
