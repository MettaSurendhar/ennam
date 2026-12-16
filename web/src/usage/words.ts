import type { Visit } from "../api/types";

const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

/** "45 min", "6 hours": rounded down, so a total is never more than what happened. */
export function duration(secs: number): string {
  if (secs < 60) return plural(Math.floor(secs), "second");
  return secs < 2 * 3600 ? `${Math.floor(secs / 60)} min` : plural(Math.floor(secs / 3600), "hour");
}
export { plural };

/** A server time (UTC) in the reader's own time: "16 Dec 2026, 3:30 pm". */
export const when = (at: string): string =>
  new Date(`${at.replace(" ", "T")}Z`).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

const COLUMNS: readonly [string, (v: Visit) => string | number | null][] = [
  ["User", (v) => v.user], ["Started (UTC)", (v) => v.started_at], ["Last seen (UTC)", (v) => v.last_at], ["Active seconds", (v) => v.active_secs],
  ["Timezone", (v) => v.timezone], ["Device", (v) => v.device], ["AI drafts", (v) => v.drafts], ["AI changes", (v) => v.changes],
  ["Scripts pasted", (v) => v.scripts], ["Rehearsals", (v) => v.rehearsals], ["Rehearsed seconds", (v) => v.practised_secs],
];

/** The log as a spreadsheet file. Every cell is a number, a time, or a word from a fixed shape, so none needs escaping. */
export const toCsv = (visits: readonly Visit[]): string =>
  [COLUMNS.map(([name]) => name), ...visits.map((v) => COLUMNS.map(([, read]) => read(v) ?? ""))].map((row) => row.join(",")).join("\r\n");
