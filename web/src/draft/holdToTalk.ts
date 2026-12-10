// Hold left Shift to talk (the developer's request, 11 Dec), like Wispr Flow's hold-a-key dictation.
// Only the left Shift: holding the right one for 8 s turns on Windows Filter Keys. Recording starts only when
// Shift is held alone for HOLD_MS, so Shift for capitals still types; any other key first cancels it.

export const HOLD_MS = 400;

export type HoldToTalk = {
  keyDown: (event: Pick<KeyboardEvent, "code" | "repeat" | "ctrlKey" | "altKey" | "metaKey">) => void;
  keyUp: (event: Pick<KeyboardEvent, "code">) => void;
  /** The window lost focus: Shift's release won't arrive, so stop now. */
  cancel: () => void;
};

export function createHoldToTalk({ start, stop, delayMs = HOLD_MS }: { start: () => void; stop: () => void; delayMs?: number }): HoldToTalk {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let talking = false;
  const clear = () => { if (timer !== null) clearTimeout(timer); timer = null; };
  const end = () => {
    clear();
    if (talking) stop();
    talking = false;
  };
  return {
    keyDown(event) {
      if (event.code !== "ShiftLeft") {
        clear(); // Shift + a letter is typing, not talking.
        return;
      }
      if (event.repeat || talking || timer !== null || event.ctrlKey || event.altKey || event.metaKey) return;
      timer = setTimeout(() => {
        timer = null;
        talking = true;
        start();
      }, delayMs);
    },
    keyUp(event) {
      if (event.code === "ShiftLeft") end();
    },
    cancel: end,
  };
}
