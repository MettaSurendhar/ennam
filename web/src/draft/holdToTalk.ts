// Hold a key to talk (the developer's request, 11 Dec), like Wispr Flow's hold-a-key dictation. Draft first used
// the left Shift (the default here, kept for the tests); since 11 Dec Prepare and Draft both pass Space, and their
// caller keeps Space out of text fields. Recording starts only when the key is held alone for HOLD_MS, so a quick
// press still types; any other key first cancels it.

export const HOLD_MS = 400;

export type HoldToTalk = {
  keyDown: (event: Pick<KeyboardEvent, "code" | "repeat" | "ctrlKey" | "altKey" | "metaKey">) => void;
  keyUp: (event: Pick<KeyboardEvent, "code">) => void;
  /** The window lost focus: Shift's release won't arrive, so stop now. */
  cancel: () => void;
};

export function createHoldToTalk({ start, stop, delayMs = HOLD_MS, code = "ShiftLeft" }: { start: () => void; stop: () => void; delayMs?: number; code?: string }): HoldToTalk {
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
      if (event.code !== code) {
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
      if (event.code === code) end();
    },
    cancel: end,
  };
}
