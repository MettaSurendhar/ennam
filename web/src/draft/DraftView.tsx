import { useState } from "react";
import { Check, Eye, X } from "lucide-react";
import { api } from "../api/client";
import type { Asset, Flow, Segment } from "../api/types";
import { buildTimeline } from "../lib/timing";
import { useSessions } from "../store/useSessions";
import { renderFlowText } from "./flowText";
import { TalkCheck } from "./TalkCheck";

type Assignment = { session_id: string; segment_id: string; asset_id: string };

const roleOf = (segment: Segment): string | null =>
  segment.role ?? (segment.kind === "opening" ? "hook" : segment.kind === "closing" ? "close" : null);

export function DraftView({
  flow,
  assets,
  assignments,
  sessionId,
  readOnly,
  onPractise,
}: {
  flow: Flow;
  assets: Asset[];
  assignments: Assignment[];
  sessionId: string;
  readOnly: boolean;
  onPractise: () => void;
}): React.ReactElement {
  const timeline = buildTimeline(flow.segments, 130);
  const [previewAsset, setPreviewAsset] = useState<Asset | null>(null);
  const [question, setQuestion] = useState<string | null>(null);

  return (
    <div className="draft-grid">
      <section className="card draft-card" aria-labelledby="draft-title">
        <h2 id="draft-title">Draft</h2>
        <p className="card-sub">Your talk, part by part, with the marks that show how to say it.</p>
        <ol className="parts">
          {flow.segments.map((segment, index) => {
            const role = roleOf(segment);
            const seconds = Math.round((timeline.segments[index]?.durationMs ?? 0) / 1000);
            const flags = flow.flags.filter((flag) => flag.segment_id === segment.id);
            const assetId = assignments.find((item) => item.segment_id === segment.id)?.asset_id;
            const asset = assets.find((item) => item.id === assetId);
            return (
              <li className="part" key={segment.id}>
                <span className="part-dot" aria-hidden="true" />
                <div className="part-head">
                  <span className="part-number">{String(index + 1).padStart(2, "0")}</span>
                  {role && <span className={`role role-${role}`}>{role}</span>}
                  <h3>{segment.title}</h3>
                  <span className="part-time">~{seconds}s</span>
                </div>
                {segment.delivery.cue && <p className="direction"><Eye size={16} aria-hidden="true" /> {segment.delivery.cue}</p>}
                <p className="segment-text">{renderFlowText(segment.text)}</p>
                {flags.map((flag) => (
                  <div className="flag-callout" key={flag.note}>
                    <strong>Check before presenting</strong>
                    <p>{flag.note}</p>
                    {flag.quote && <q>{flag.quote}</q>}
                  </div>
                ))}
                {(asset || (!readOnly && assets.length > 0)) && (
                  <div className="part-slide">
                    {asset && (
                      <button className="slide-preview-button" type="button" aria-label={`Preview slide for ${segment.title}`} onClick={() => setPreviewAsset(asset)}>
                        <img src={api.assetUrl(asset.id)} alt={asset.label ?? asset.filename} />
                      </button>
                    )}
                    {!readOnly && (
                      <select
                        aria-label={`Assign slide to ${segment.title}`}
                        value={assetId ?? ""}
                        onChange={(event) => void api.assignAsset(sessionId, segment.id, event.target.value || null).then(() => useSessions.getState().openSession(sessionId))}
                      >
                        <option value="">No slide</option>
                        {assets.map((item) => <option value={item.id} key={item.id}>{item.label || item.filename}</option>)}
                      </select>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <TalkCheck flow={flow} estimateSeconds={Math.round(timeline.durationMs / 1000)} sessionId={sessionId} readOnly={readOnly} onQuestion={setQuestion} onPractise={onPractise} />

      {previewAsset && (
        <div className="bottom-sheet-backdrop" role="presentation" onClick={() => setPreviewAsset(null)}>
          <section className="slide-preview" role="dialog" aria-modal="true" aria-label="Slide preview" onClick={(event) => event.stopPropagation()}>
            <button type="button" aria-label="Close preview" onClick={() => setPreviewAsset(null)}><X size={18} /></button>
            <img src={api.assetUrl(previewAsset.id)} alt={previewAsset.label ?? previewAsset.filename} />
          </section>
        </div>
      )}
      {question && (
        <div className="bottom-sheet-backdrop" role="presentation" onClick={() => setQuestion(null)}>
          <section className="bottom-sheet" role="dialog" aria-modal="true" aria-label="Check question" onClick={(event) => event.stopPropagation()}>
            <strong>{question}</strong>
            <p className="sheet-note">To add the answer, tell Ennam in “Change the talk” on the Prepare step.</p>
            <button type="button" onClick={() => setQuestion(null)}><Check size={18} /> Got it</button>
          </section>
        </div>
      )}
    </div>
  );
}
