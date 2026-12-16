import { Link } from "react-router-dom";
import { useUsage } from "../store/useUsage";
import { Icon } from "../ui/Icon";

const many = (n: number, one: string): string => `${n} ${one}${n === 1 ? "" : "s"}`;

export const PasteScriptLink = (): React.ReactElement => (
  <Link className="btn sm" to="/script" style={{ marginLeft: "auto", flex: "none" }}><Icon name="file" size="sm" /> Paste my script</Link>
);

/** Beside "Draft my talk": the free limit before it's used, and what to do once it is. */
export function DraftsLeft({ hasDraft }: { hasDraft: boolean }): React.ReactElement | null {
  const drafts = useUsage((s) => s.drafts);
  if (!drafts) return null;
  if (drafts.left > 0) {
    return <p className="note free-beta"><Icon name="info" size="sm" /><span>Free beta: {many(drafts.limit, "AI draft")} a day{drafts.limit > 1 ? `, ${drafts.left} left` : ""}. Rehearsing is unlimited.</span></p>;
  }
  return (
    <div className="alert info free-beta"><Icon name="info" size="sm" />
      <span>You've used today's {drafts.limit === 1 ? "AI draft" : many(drafts.limit, "AI draft")}. You can still {hasDraft ? "edit and rehearse this talk, or " : ""}paste your own script and rehearse. Your next draft opens tomorrow.</span>
      <PasteScriptLink />
    </div>
  );
}

/** Under the Draft's dock: the AI changes left today. */
export function ChangesLeft(): React.ReactElement | null {
  const changes = useUsage((s) => s.changes);
  if (!changes) return null;
  return (
    <p className="changes-left" role="status">
      {changes.left > 0
        ? `${changes.left} of ${many(changes.limit, "AI change")} left today. Editing a part yourself is unlimited.`
        : "You've used today's AI changes. You can still edit each part yourself, and rehearse."}
    </p>
  );
}
