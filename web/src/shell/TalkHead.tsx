import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import type { SessionDetail } from "../api/types";
import { backStep } from "./progress";
import { formatMinutes, STEPS, type Step } from "../talk/model";
import { Icon } from "../ui/Icon";

// The talk's row under the header: its details, Files and, on a sample, Duplicate. Its title is the
// header's heading (renamed there), and its steps (the curved thread) sit in the header's #hdr-steps slot.
// On Prepare the row keeps only Duplicate: files are added in "Tell Ennam about the talk".
export function TalkHead({ detail, step, hasRun, onDuplicate }: {
  detail: SessionDetail;
  step: Step;
  hasRun: boolean;
  onDuplicate: () => void;
}): React.ReactElement {
  const navigate = useNavigate();
  const { session, latest_flow } = detail;
  const sample = session.is_demo === 1;
  const parts = latest_flow?.flow.segments.length ?? 0;
  const meta = latest_flow
    ? [formatMinutes(latest_flow.flow.target_seconds ?? session.target_seconds) && `${formatMinutes(latest_flow.flow.target_seconds ?? session.target_seconds)} talk`, `${parts} parts`, sample ? "Sample, read only" : ""].filter(Boolean).join(" · ")
    : "New talk · tell Ennam about it below";
  const canGo = (id: Step): boolean => id === "prepare" || ((id === "draft" || id === "flow" || id === "rehearse") && Boolean(latest_flow)) || (id === "report" && hasRun);
  // Files isn't a step: while it's open, the thread shows the step it was opened from, and pressing it again goes back.
  const shown = step === "slides" ? backStep(session.id, Boolean(latest_flow)) : step;
  const current = STEPS.findIndex((s) => s.id === shown);
  const files = detail.assets.length + (detail.materials?.length ?? 0);
  const toggleFiles = () => navigate(`/talk/${session.id}/${step === "slides" ? shown : "slides"}`);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById("hdr-steps")); }, []);

  const steps = (
    <nav className="steps" aria-label="Steps">
      {STEPS.map((s, i) => {
        const ok = canGo(s.id);
        const on = shown === s.id;
        const done = ok && !on && (current < 0 || i < current);
        return (
          <button type="button" key={s.id} className={`step${on ? " on" : ""}${done ? " done" : ""}`} disabled={!ok}
            aria-current={on ? "step" : undefined} data-tour-target={s.id === "draft" ? "draft-step" : s.id === "rehearse" ? "rehearse-tab" : undefined}
            onClick={() => navigate(`/talk/${session.id}/${s.id}`)}>
            <span className="sd" />{s.label}
          </button>
        );
      })}
    </nav>
  );

  const prepare = step === "prepare";
  const row = !prepare || sample;
  return (
    <header className={`thead slim${step === "rehearse" ? " compact" : ""}${row ? "" : " empty"}`}>
      {row && (
        <div className="th-top">
          <div>{!prepare && <p className="th-meta">{meta}</p>}</div>
          <div className="th-actions">
            {!prepare && <button type="button" className={`qa-pill${step === "slides" ? " on" : ""}`} data-tour-target="slides-tab" aria-pressed={step === "slides"} onClick={toggleFiles}><Icon name="file" size="sm" /> Files{files > 0 && <span className="count" aria-label={`${files} files`}>{files}</span>}</button>}
            {sample && <button type="button" className="qa-pill" onClick={onDuplicate}><Icon name="copy" size="sm" /> Duplicate to edit</button>}
          </div>
        </div>
      )}
      {slot && createPortal(steps, slot)}
    </header>
  );
}
