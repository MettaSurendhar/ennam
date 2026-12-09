import { describe, expect, it } from "vitest";
import { formatMinutes, updatedLabel } from "./format";

describe("shell labels", () => {
  it("formats target lengths in minutes", () => {
    expect(formatMinutes(90)).toBe("1.5 min");
    expect(formatMinutes(120)).toBe("2 min");
    expect(formatMinutes(null)).toBe("");
  });

  it("says when a talk was updated", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(updatedLabel("2026-12-10 09:00:00", now)).toBe("Updated today");
    expect(updatedLabel("2026-12-01 09:00:00", now)).toBe("Updated earlier");
  });
});
