import type { Session } from "../api/types";

// The demo shown first on Home: Kavya's project review (docs/ROUND3.md, K9).
export const FEATURED_DEMO_ID = "demo-student-review";

// The guided tour has a Slides step, so it uses the demo that has slides.
export const TOUR_DEMO_ID = "demo-wispr-flow";

export function orderDemos(sessions: Session[]): Session[] {
  const demos = sessions.filter((session) => session.is_demo === 1);
  return [
    ...demos.filter((session) => session.id === FEATURED_DEMO_ID),
    ...demos.filter((session) => session.id !== FEATURED_DEMO_ID),
  ];
}
