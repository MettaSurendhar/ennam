import { api } from "../api/client";
import { wakeServer } from "../shell/server";
import { useRecorder } from "../store/useRecorder";

// Tells the server Ennam is in use, for the usage log (server/src/db/repo/visits.ts): how many seconds, the
// timezone and phone or computer. Time counts only while the page is on screen and someone is there.

const TELL_EVERY_SECS = 30;
/** With no touch, key or scroll for this long, nobody is there. */
const AWAY_MS = 60_000;

/** Speaking needs no touching: a recording or a rehearsal counts as being there. */
const speaking = (): boolean => useRecorder.getState().status === "recording" || location.hash.includes("/rehearse");

const timezone = (): string | null => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; }
};

export function countVisit(): () => void {
  let secs = 0;
  let sinceTold = 0;
  let lastTouch = Date.now();
  let awake = false;
  const touched = (): void => { lastTouch = Date.now(); };

  const tell = (leaving = false): void => {
    if (!awake) return;
    const telling = Math.min(120, secs);
    secs -= telling;
    sinceTold = 0;
    api.visit({ active_secs: telling, timezone: timezone(), device: window.matchMedia("(pointer: coarse)").matches ? "phone" : "computer" }, leaving)
      .catch(() => { secs += telling; });
  };
  const hidden = (): void => { if (document.visibilityState === "hidden" && secs > 0) tell(true); };

  const clock = window.setInterval(() => {
    if (document.visibilityState === "visible" && (Date.now() - lastTouch < AWAY_MS || speaking())) secs += 1;
    sinceTold += 1;
    if (secs > 0 && sinceTold >= TELL_EVERY_SECS) tell();
  }, 1000);
  const touches = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
  touches.forEach((name) => window.addEventListener(name, touched, { passive: true }));
  document.addEventListener("visibilitychange", hidden);
  let stopped = false;
  void wakeServer().then(() => { if (!stopped) { awake = true; tell(); } });

  return () => {
    stopped = true;
    awake = false;
    window.clearInterval(clock);
    touches.forEach((name) => window.removeEventListener(name, touched));
    document.removeEventListener("visibilitychange", hidden);
  };
}
