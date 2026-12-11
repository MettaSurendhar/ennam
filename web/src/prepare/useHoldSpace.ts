import { useEffect } from "react";
import { createHoldToTalk } from "../draft/holdToTalk";

/** A key press inside a field or on a button belongs to it: Space types a space or presses the button. */
export const ownsKeys = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest("input, textarea, select, button, [contenteditable='true']") !== null;

/** Hold Space to talk (the Voice dock): held alone for a moment it starts the recorder, letting go stops it. */
export function useHoldSpace(enabled: boolean, start: () => void, stop: () => void): void {
  useEffect(() => {
    if (!enabled) return;
    const hold = createHoldToTalk({ start, stop, code: "Space" });
    const onDown = (event: KeyboardEvent) => {
      if (ownsKeys(event.target)) return;
      if (event.code === "Space") event.preventDefault(); // not a page scroll
      hold.keyDown(event);
    };
    const onUp = (event: KeyboardEvent) => { if (!ownsKeys(event.target)) hold.keyUp(event); };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", hold.cancel);
    return () => {
      hold.cancel();
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", hold.cancel);
    };
  }, [enabled]);
}
