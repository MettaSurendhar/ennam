import crypto from "node:crypto";
import type { EnnamDatabase } from "../index.js";
import { createId } from "../../lib/ids.js";
import { today } from "../../lib/dailyLimits.js";

// The usage log: one row a visit, with when, how long and what was done. Never a name, an address, an IP, or a
// word of a brief or talk. A visitor is a one-way code of the browser's key, because the key itself opens talks.

export type Did = "drafts" | "changes" | "scripts" | "rehearsals";
export type Beat = { active_secs: number; timezone: string | null; device: "phone" | "computer" | null };
export type VisitRow = {
  id: string; visitor: string; started_at: string; last_at: string; active_secs: number; timezone: string | null; device: string | null;
  drafts: number; changes: number; scripts: number; rehearsals: number; practised_secs: number;
};
export type UsageSummary = {
  since: string | null; visitors: number; people: number; came_back: number; visits: number;
  drafts: number; changes: number; scripts: number; rehearsals: number; practised_secs: number; active_secs: number;
};

/** After this long away, coming back is a new visit. */
const NEW_VISIT_MS = 30 * 60_000;
const MAX_RUN_SECS = 3600;
const MAX_ROWS = 5000;

const stamp = (ms: number): string => new Date(ms).toISOString().slice(0, 19).replace("T", " ");
const msOf = (at: string): number => Date.parse(`${at.replace(" ", "T")}Z`);
const visitorOf = (clientId: string): string => crypto.createHash("sha256").update(`ennam-visitor:${clientId}`).digest("hex").slice(0, 16);

const isCounted = (db: EnnamDatabase, visitor: string): boolean => !db.prepare("SELECT 1 FROM not_counted WHERE visitor = ?").get(visitor);

function currentVisit(db: EnnamDatabase, clientId: string, now: number): VisitRow | null {
  const visitor = visitorOf(clientId);
  if (!isCounted(db, visitor)) return null;
  const last = db.prepare("SELECT * FROM visits WHERE visitor = ? ORDER BY last_at DESC LIMIT 1").get(visitor) as VisitRow | undefined;
  if (last && now - msOf(last.last_at) < NEW_VISIT_MS) return last;
  const id = createId();
  db.prepare("INSERT INTO visits (id, visitor, started_at, last_at) VALUES (?, ?, ?, ?)").run(id, visitor, stamp(now), stamp(now));
  return db.prepare("SELECT * FROM visits WHERE id = ?").get(id) as VisitRow;
}

/** The app says it's still in use. A visit's active time is never more than the time since it started. */
export function beat(db: EnnamDatabase, clientId: string, input: Beat, now = Date.now()): void {
  const visit = currentVisit(db, clientId, now);
  if (!visit) return;
  const longest = Math.max(0, Math.round((now - msOf(visit.started_at)) / 1000));
  db.prepare("UPDATE visits SET last_at = ?, active_secs = MIN(?, active_secs + ?), timezone = COALESCE(?, timezone), device = COALESCE(?, device) WHERE id = ?")
    .run(stamp(now), longest, Math.round(input.active_secs), input.timezone, input.device, visit.id);
}

/** One thing done in Ennam: a draft, a change, a pasted script, or a rehearsal with its length. */
export function countDone(db: EnnamDatabase, clientId: string, what: Did, practisedSecs = 0, now = Date.now()): void {
  const visit = currentVisit(db, clientId, now);
  if (!visit) return;
  db.prepare(`UPDATE visits SET ${what} = ${what} + 1, practised_secs = practised_secs + ?, last_at = ? WHERE id = ?`)
    .run(Math.min(MAX_RUN_SECS, Math.max(0, Math.round(practisedSecs))), stamp(now), visit.id);
}

/** The developer's own browsers are left out, with what they've done so far. */
export function dontCount(db: EnnamDatabase, clientId: string): void {
  const visitor = visitorOf(clientId);
  db.transaction(() => {
    db.prepare("INSERT OR IGNORE INTO not_counted (visitor) VALUES (?)").run(visitor);
    db.prepare("DELETE FROM visits WHERE visitor = ?").run(visitor);
  })();
}
export const isLeftOut = (db: EnnamDatabase, clientId: string): boolean => !isCounted(db, visitorOf(clientId));

const DID_SOMETHING = "drafts + changes + scripts + rehearsals > 0";

/** `people` did something: drafted, changed, pasted or rehearsed a talk. Opening the page alone isn't using it. */
export function usageSummary(db: EnnamDatabase): UsageSummary {
  const totals = db.prepare(`
    SELECT MIN(started_at) AS since, COUNT(DISTINCT visitor) AS visitors, COUNT(DISTINCT CASE WHEN ${DID_SOMETHING} THEN visitor END) AS people,
      COUNT(*) AS visits, COALESCE(SUM(drafts), 0) AS drafts, COALESCE(SUM(changes), 0) AS changes, COALESCE(SUM(scripts), 0) AS scripts,
      COALESCE(SUM(rehearsals), 0) AS rehearsals, COALESCE(SUM(practised_secs), 0) AS practised_secs, COALESCE(SUM(active_secs), 0) AS active_secs
    FROM visits
  `).get() as Omit<UsageSummary, "came_back">;
  const days = new Map<string, Set<string>>();
  for (const { visitor, started_at: at } of db.prepare("SELECT visitor, started_at FROM visits").all() as { visitor: string; started_at: string }[]) {
    days.set(visitor, (days.get(visitor) ?? new Set<string>()).add(today(msOf(at))));
  }
  return { ...totals, came_back: [...days.values()].filter((d) => d.size > 1).length };
}

/** Newest first, each visitor as "User 1", "User 2"… in the order they first came. */
export function usageLog(db: EnnamDatabase): (Omit<VisitRow, "id" | "visitor"> & { user: number })[] {
  const visitors = db.prepare("SELECT visitor FROM visits GROUP BY visitor ORDER BY MIN(started_at), visitor").all() as { visitor: string }[];
  const numbers = new Map(visitors.map((r, i) => [r.visitor, i + 1]));
  const rows = db.prepare("SELECT * FROM visits ORDER BY started_at DESC LIMIT ?").all(MAX_ROWS) as VisitRow[];
  return rows.map(({ id: _id, visitor, ...row }) => ({ user: numbers.get(visitor)!, ...row }));
}
