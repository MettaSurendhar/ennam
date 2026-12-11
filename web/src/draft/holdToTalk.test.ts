import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHoldToTalk, HOLD_MS } from "./holdToTalk";

const key = (code: string, extra: Partial<{ repeat: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) =>
  ({ code, repeat: false, ctrlKey: false, altKey: false, metaKey: false, ...extra });

describe("hold left Shift to talk", () => {
  let calls: string[];
  let hold: ReturnType<typeof createHoldToTalk>;
  beforeEach(() => {
    vi.useFakeTimers();
    calls = [];
    hold = createHoldToTalk({ start: () => calls.push("start"), stop: () => calls.push("stop") });
  });
  afterEach(() => vi.useRealTimers());

  it("starts after Shift is held alone, and stops on release", () => {
    hold.keyDown(key("ShiftLeft"));
    vi.advanceTimersByTime(HOLD_MS - 1);
    expect(calls).toEqual([]);
    vi.advanceTimersByTime(1);
    hold.keyDown(key("ShiftLeft", { repeat: true }));
    hold.keyUp(key("ShiftLeft"));
    expect(calls).toEqual(["start", "stop"]);
  });

  it("does nothing for a quick tap, or Shift with a letter (typing a capital)", () => {
    hold.keyDown(key("ShiftLeft"));
    hold.keyUp(key("ShiftLeft"));
    hold.keyDown(key("ShiftLeft"));
    hold.keyDown(key("KeyA"));
    vi.advanceTimersByTime(HOLD_MS * 3);
    hold.keyUp(key("ShiftLeft"));
    expect(calls).toEqual([]);
  });

  it("ignores the right Shift and shortcuts like Ctrl+Shift", () => {
    hold.keyDown(key("ShiftRight"));
    vi.advanceTimersByTime(HOLD_MS * 2);
    hold.keyDown(key("ShiftLeft", { ctrlKey: true }));
    vi.advanceTimersByTime(HOLD_MS * 2);
    expect(calls).toEqual([]);
  });

  it("stops when the window loses focus mid-recording", () => {
    hold.keyDown(key("ShiftLeft"));
    vi.advanceTimersByTime(HOLD_MS);
    hold.cancel();
    hold.keyUp(key("ShiftLeft"));
    expect(calls).toEqual(["start", "stop"]);
  });
});

describe("createHoldToTalk with another key", () => {
  it("holds Space to talk when asked, and ignores left Shift then", () => {
    vi.useFakeTimers();
    const calls: string[] = [];
    const hold = createHoldToTalk({ start: () => calls.push("start"), stop: () => calls.push("stop"), code: "Space" });
    const down = (code: string) => hold.keyDown({ code, repeat: false, ctrlKey: false, altKey: false, metaKey: false });
    down("ShiftLeft");
    vi.advanceTimersByTime(HOLD_MS + 10);
    expect(calls).toEqual([]);
    down("Space");
    vi.advanceTimersByTime(HOLD_MS + 10);
    hold.keyUp({ code: "Space" });
    expect(calls).toEqual(["start", "stop"]);
    vi.useRealTimers();
  });
});
