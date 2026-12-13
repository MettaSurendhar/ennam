import type { Session } from "../api/types";

// The sample talk: the one "Watch the demo" builds, seeded from a real play of the demo. Home shows it
// first, and the guided tour walks through it.
export const FEATURED_DEMO_ID = "demo-ennam-pitch";

export function orderDemos(sessions: Session[]): Session[] {
  const demos = sessions.filter((session) => session.is_demo === 1);
  return [
    ...demos.filter((session) => session.id === FEATURED_DEMO_ID),
    ...demos.filter((session) => session.id !== FEATURED_DEMO_ID),
  ];
}
