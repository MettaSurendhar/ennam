import { describe, expect, it } from "vitest";
import { updatedLabel } from "./format";

describe("updatedLabel", () => {
  it("says when a talk was updated", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(updatedLabel("2026-12-10 09:00:00", now)).toBe("Updated today");
    expect(updatedLabel("2026-12-01 09:00:00", now)).toBe("Updated earlier");
  });
});
