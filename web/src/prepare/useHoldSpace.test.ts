import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDoubleTapHold, DOUBLE_MS, SECOND_HOLD_MS } from "./useHoldSpace";

describe("createDoubleTapHold", () => {
  let calls: string[];
  const make = () => createDoubleTapHold({ start: () => calls.push("start"), stop: () => calls.push("stop"), onSingleTap: () => calls.push("tap") });
  beforeEach(() => { vi.useFakeTimers(); calls = []; });
  afterEach(() => vi.useRealTimers());

  it("starts on a double tap held, and stops on letting go", () => {
    const g = make();
    g.keyDown(); g.keyUp();
    vi.advanceTimersByTime(100);
    g.keyDown();
    vi.advanceTimersByTime(SECOND_HOLD_MS + 10);
    expect(calls).toEqual(["start"]);
    g.keyUp();
    expect(calls).toEqual(["start", "stop"]);
  });

  it("a single tap is a single tap: no recording, and the tap goes through once", () => {
    const g = make();
    g.keyDown(); g.keyUp();
    vi.advanceTimersByTime(DOUBLE_MS + 10);
    expect(calls).toEqual(["tap"]);
  });

  it("a single press held long doesn't record", () => {
    const g = make();
    g.keyDown();
    vi.advanceTimersByTime(2000);
    g.keyUp();
    vi.advanceTimersByTime(DOUBLE_MS + 10);
    expect(calls).toEqual(["tap"]);
  });

  it("a quick double tap without holding does nothing", () => {
    const g = make();
    g.keyDown(); g.keyUp();
    vi.advanceTimersByTime(80);
    g.keyDown(); g.keyUp();
    vi.advanceTimersByTime(DOUBLE_MS + 10);
    expect(calls).toEqual([]);
  });

  it("taps too far apart are two single taps", () => {
    const g = make();
    g.keyDown(); g.keyUp();
    vi.advanceTimersByTime(DOUBLE_MS + 10);
    g.keyDown();
    vi.advanceTimersByTime(SECOND_HOLD_MS + 10);
    g.keyUp();
    vi.advanceTimersByTime(DOUBLE_MS + 10);
    expect(calls).toEqual(["tap", "tap"]);
  });

  it("cancel stops a recording that's going", () => {
    const g = make();
    g.keyDown(); g.keyUp(); g.keyDown();
    vi.advanceTimersByTime(SECOND_HOLD_MS + 10);
    g.cancel();
    expect(calls).toEqual(["start", "stop"]);
  });

  it("forget (a page change, or the window losing focus) leaves the recording going until Space is let go", () => {
    const g = make();
    g.keyDown(); g.keyUp(); g.keyDown();
    vi.advanceTimersByTime(SECOND_HOLD_MS + 10);
    g.forget();
    expect(calls).toEqual(["start"]);
    g.keyUp();
    expect(calls).toEqual(["start", "stop"]);
  });

  it("forget drops a tap that was waiting for its second", () => {
    const g = make();
    g.keyDown(); g.keyUp();
    g.forget();
    vi.advanceTimersByTime(DOUBLE_MS + 10);
    expect(calls).toEqual([]);
  });
});
