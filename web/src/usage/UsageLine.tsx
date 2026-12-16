import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { UsageTotals } from "../api/types";
import { useServer } from "../shell/server";
import { duration, plural } from "./words";

/** On Home: how much Ennam has been used. Real numbers, shown only once there are enough (SHOW_USAGE_FROM). */
export function UsageLine(): React.ReactElement | null {
  const awake = useServer((s) => s.awake);
  const [totals, setTotals] = useState<UsageTotals | null>(null);
  useEffect(() => {
    if (!awake) return;
    let here = true;
    api.getTotals().then((r) => { if (here) setTotals(r.totals); }).catch(() => undefined);
    return () => { here = false; };
  }, [awake]);
  if (!totals) return null;
  return (
    <p className="usage-line">
      <strong>{plural(totals.rehearsals, "rehearsal")}</strong> · <strong>{duration(totals.practised_secs)}</strong> practised · <strong>{plural(totals.people, "person", "people")}</strong>
    </p>
  );
}
