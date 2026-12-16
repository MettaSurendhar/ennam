import { describe, expect, it } from "vitest";
import { duration, toCsv } from "./words";

describe("the usage numbers in words", () => {
  it("never rounds a time up", () => {
    expect([0, 1, 59, 119, 7199, 7200, 25_199].map(duration)).toEqual(["0 seconds", "1 second", "59 seconds", "1 min", "119 min", "2 hours", "6 hours"]);
  });
  it("makes a spreadsheet with one row a visit", () => {
    const visit = { user: 1, started_at: "2026-12-16 10:00:00", last_at: "2026-12-16 10:05:00", active_secs: 240, timezone: null, device: "phone", drafts: 1, changes: 0, scripts: 0, rehearsals: 2, practised_secs: 90 };
    expect(toCsv([visit]).split("\r\n")).toEqual([
      "User,Started (UTC),Last seen (UTC),Active seconds,Timezone,Device,AI drafts,AI changes,Scripts pasted,Rehearsals,Rehearsed seconds",
      "1,2026-12-16 10:00:00,2026-12-16 10:05:00,240,,phone,1,0,0,2,90",
    ]);
  });
});
