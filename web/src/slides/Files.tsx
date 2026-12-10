import { useNavigate } from "react-router-dom";
import type { SessionDetail } from "../api/types";
import { Materials } from "../prepare/Materials";
import { STEPS, type Step } from "../talk/model";
import { Icon } from "../ui/Icon";
import { Slides } from "./Slides";

/** The step to go back to: where Files was opened from, else the talk's furthest open step. */
export function backStep(from: unknown, hasDraft: boolean): Exclude<Step, "slides"> {
  const known = STEPS.find((s) => s.id === from);
  return known ? known.id : hasDraft ? "draft" : "prepare";
}

// Files (the developer's manual test, 10 Dec): every file of the talk in one place, the material Ennam
// reads and the slides that pair with parts, with a way back to the step it was opened from.
export function Files({ detail, from }: { detail: SessionDetail; from: unknown }): React.ReactElement {
  const navigate = useNavigate();
  const back = backStep(from, Boolean(detail.latest_flow));
  const label = STEPS.find((s) => s.id === back)?.label ?? "Prepare";
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="row">
        <button type="button" className="btn sm ghost" onClick={() => navigate(`/talk/${detail.session.id}/${back}`)}>
          <Icon name="arrowL" size="sm" /> Back to {label}
        </button>
      </div>
      <Materials talkId={detail.session.id} materials={detail.materials ?? []} readOnly={detail.session.is_demo === 1} />
      <Slides detail={detail} />
    </div>
  );
}
