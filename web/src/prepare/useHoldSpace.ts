import { useEffect } from "react";

/** Two taps closer than this make a double tap. */
export const DOUBLE_MS = 350;
/** After the second tap, Space held this long starts the recorder. */
export const SECOND_HOLD_MS = 200;

/** A text field owns Space: it types a space there. */
export const ownsKeys = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest("input, textarea, select, [contenteditable='true']") !== null;

/** `forget` drops a half-made gesture (a tap waiting for its second) but leaves a recording going. */
export type DoubleTapHold = { keyDown: () => void; keyUp: () => void; cancel: () => void; forget: () => void };

/**
 * Double-tap and hold Space to talk (the developer's request, 12 Dec): tap, then press again and hold; letting go
 * stops. A single tap, once no second tap follows, runs `onSingleTap` (so Space can still press a focused button).
 */
export function createDoubleTapHold({ start, stop, onSingleTap, gapMs = DOUBLE_MS, holdMs = SECOND_HOLD_MS }: {
  start: () => void; stop: () => void; onSingleTap?: () => void; gapMs?: number; holdMs?: number;
}): DoubleTapHold {
  let tapTimer: ReturnType<typeof setTimeout> | null = null;
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let second = false;
  let talking = false;
  const clear = () => {
    if (tapTimer !== null) clearTimeout(tapTimer);
    if (holdTimer !== null) clearTimeout(holdTimer);
    tapTimer = null;
    holdTimer = null;
  };
  return {
    keyDown() {
      if (talking) return;
      if (tapTimer !== null) {
        clearTimeout(tapTimer);
        tapTimer = null;
        second = true;
        holdTimer = setTimeout(() => { holdTimer = null; talking = true; start(); }, holdMs);
      } else {
        second = false;
      }
    },
    keyUp() {
      if (talking) { talking = false; second = false; stop(); return; }
      if (holdTimer !== null) { clearTimeout(holdTimer); holdTimer = null; second = false; return; }
      if (!second) tapTimer = setTimeout(() => { tapTimer = null; onSingleTap?.(); }, gapMs);
    },
    cancel() {
      clear();
      if (talking) stop();
      talking = false;
      second = false;
    },
    forget() {
      clear();
      second = false;
    },
  };
}

// A hold outlives the page and the window it started in (switch pages or tabs and the recording goes on):
// letting go of Space anywhere stops it.
let held: (() => void) | null = null;
const endHeld = (): void => { held = null; window.removeEventListener("keyup", releaseHeld, true); };
function releaseHeld(event: KeyboardEvent): void {
  if (event.code !== "Space" || !held) return;
  const stop = held;
  endHeld();
  stop();
}

/**
 * Double-tap and hold Space to talk (Prepare and Draft). Space in a text field still types; anywhere else the
 * gesture owns it, and a single tap on a focused button still presses that button.
 */
export function useHoldSpace(enabled: boolean, start: () => void, stop: () => void): void {
  useEffect(() => {
    if (!enabled) return;
    let tapped: HTMLElement | null = null;
    const gesture = createDoubleTapHold({
      start: () => { start(); held = stop; window.addEventListener("keyup", releaseHeld, true); },
      stop: () => { if (!held) return; endHeld(); stop(); },
      onSingleTap: () => { tapped?.click(); },
    });
    const onDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || ownsKeys(event.target)) return;
      event.preventDefault(); // no page scroll, no button press yet
      if (event.repeat) return;
      const target = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("button, [role='button'], summary, a[href]") : null;
      tapped = target;
      gesture.keyDown();
    };
    const onUp = (event: KeyboardEvent) => {
      if (event.code !== "Space" || ownsKeys(event.target)) return;
      event.preventDefault();
      gesture.keyUp();
    };
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keyup", onUp, true);
    window.addEventListener("blur", gesture.forget);
    return () => {
      gesture.forget();
      window.removeEventListener("keydown", onDown, true);
      window.removeEventListener("keyup", onUp, true);
      window.removeEventListener("blur", gesture.forget);
    };
  }, [enabled]);
}
