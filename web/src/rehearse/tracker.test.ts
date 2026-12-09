import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildScript } from "./script";
import { FINISH_DELAY_MS, RunTracker } from "./tracker";

const script = buildScript([{ id: "s1", title: "T", text: "We tested it with *60 students* in one class." }]);
const all = "we tested it with sixty students in one class";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// REHEARSAL.md §10.1: auto-finish.
describe("auto-finish", () => {
  it("interim text reaching the end does not finish the run", () => {
    const onFinish = vi.fn();
    const tracker = new RunTracker(script.words, onFinish);
    const live = tracker.update(all, "we tested it");
    expect(live.pos).toBe(script.words.length);
    vi.advanceTimersByTime(FINISH_DELAY_MS * 2);
    expect(onFinish).not.toHaveBeenCalled();
  });

  it("final text reaching the end finishes it after 900 ms", () => {
    const onFinish = vi.fn();
    const tracker = new RunTracker(script.words, onFinish);
    tracker.update(all, all);
    vi.advanceTimersByTime(FINISH_DELAY_MS - 1);
    expect(onFinish).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("a revised result that loses the end cancels the pending finish", () => {
    const onFinish = vi.fn();
    const tracker = new RunTracker(script.words, onFinish);
    tracker.update(all, all);
    tracker.update("we tested it with sixty students", "we tested it with sixty students");
    vi.advanceTimersByTime(FINISH_DELAY_MS * 2);
    expect(onFinish).not.toHaveBeenCalled();
  });

  it("scores from everything heard, including the last interim", () => {
    const tracker = new RunTracker(script.words, () => undefined);
    tracker.update(all, "we tested it with");
    expect(tracker.final().pos).toBe(script.words.length);
  });
});
