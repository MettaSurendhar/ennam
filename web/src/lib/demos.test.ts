import { describe, expect, it } from "vitest";
import type { Session } from "../api/types";
import { FEATURED_DEMO_ID, orderDemos } from "./demos";

const session = (id: string, isDemo: number): Session => ({
  id,
  client_id: isDemo ? null : "browser",
  title: id,
  mode: "presentation",
  target_seconds: 90,
  is_demo: isDemo,
  created_at: "2026-12-10 10:00:00",
  updated_at: "2026-12-10 10:00:00",
});

describe("orderDemos", () => {
  it("puts the student demo first and leaves out owned talks", () => {
    const ordered = orderDemos([session("demo-wispr-flow", 1), session("mine", 0), session(FEATURED_DEMO_ID, 1)]);
    expect(ordered.map((item) => item.id)).toEqual([FEATURED_DEMO_ID, "demo-wispr-flow"]);
  });

  it("keeps the order when the student demo is missing", () => {
    expect(orderDemos([session("demo-a", 1), session("demo-b", 1)]).map((item) => item.id)).toEqual(["demo-a", "demo-b"]);
  });
});
