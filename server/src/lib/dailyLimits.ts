import type { EnnamDatabase } from "../db/index.js";
import { ApiError } from "./errors.js";

// The free beta's fair share: how many AI drafts and changes one browser gets a day. Off unless
// FREE_DRAFTS_PER_DAY / FREE_CHANGES_PER_DAY are set, so your own keys are never capped. Only what
// works counts: a failed call is given back. Rehearsing never uses this.

export type DailyKind = "draft" | "change";
export type DailyUse = Record<"drafts" | "changes", { limit: number; left: number } | null>;

const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;
/** The day in India, where the beta's speakers are: limits start again at their midnight. */
export const today = (now = Date.now()): string => new Date(now + INDIA_OFFSET_MS).toISOString().slice(0, 10);

function limitOf(kind: DailyKind): number | null {
  const value = Number(kind === "draft" ? process.env.FREE_DRAFTS_PER_DAY : process.env.FREE_CHANGES_PER_DAY);
  return Number.isInteger(value) && value > 0 ? value : null;
}

const usedToday = (db: EnnamDatabase, clientId: string, kind: DailyKind): number =>
  (db.prepare("SELECT used FROM daily_use WHERE client_id = ? AND day = ? AND kind = ?").get(clientId, today(), kind) as { used: number } | undefined)?.used ?? 0;

function leftOf(db: EnnamDatabase, clientId: string, kind: DailyKind): { limit: number; left: number } | null {
  const limit = limitOf(kind);
  return limit === null ? null : { limit, left: Math.max(0, limit - usedToday(db, clientId, kind)) };
}

/** What this browser has left today; null where there's no limit. */
export const dailyUse = (db: EnnamDatabase, clientId: string): DailyUse =>
  ({ drafts: leftOf(db, clientId, "draft"), changes: leftOf(db, clientId, "change") });

function message(kind: DailyKind, limit: number): string {
  if (kind === "draft") {
    return `You've used today's ${limit === 1 ? "AI draft" : `${limit} AI drafts`}. Paste your own script and rehearse now, or come back tomorrow for your next draft.`;
  }
  return `You've used today's ${limit === 1 ? "AI change" : `${limit} AI changes`}. You can still edit each part yourself, and rehearse. More open tomorrow.`;
}

/** Takes one use, or says the day's are gone. Returns how to give it back if the call fails. */
export function takeDaily(db: EnnamDatabase, clientId: string, kind: DailyKind): () => void {
  const limit = limitOf(kind);
  if (limit === null) return () => undefined;
  if (usedToday(db, clientId, kind) >= limit) throw new ApiError(429, "DAILY_LIMIT", message(kind, limit));
  const day = today();
  db.prepare("DELETE FROM daily_use WHERE day < ?").run(day);
  db.prepare(`
    INSERT INTO daily_use (client_id, day, kind, used) VALUES (?, ?, ?, 1)
    ON CONFLICT (client_id, day, kind) DO UPDATE SET used = used + 1
  `).run(clientId, day, kind);
  return () => { db.prepare("UPDATE daily_use SET used = used - 1 WHERE client_id = ? AND day = ? AND kind = ? AND used > 0").run(clientId, day, kind); };
}
