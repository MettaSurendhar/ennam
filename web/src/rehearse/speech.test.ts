import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createListener, type RecognitionLike } from "./speech";

// A recogniser that behaves like Chrome's: results accumulate for the whole session,
// onend fires after stop(), and start() throws if a session is already running.
class FakeRecognition implements RecognitionLike {
  static all: FakeRecognition[] = [];
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  lang = "";
  running = false;
  starts = 0;
  results: { transcript: string; isFinal: boolean }[] = [];
  onstart: (() => void) | null = null;
  onresult: RecognitionLike["onresult"] = null;
  onerror: RecognitionLike["onerror"] = null;
  onend: (() => void) | null = null;
  constructor() { FakeRecognition.all.push(this); }
  start(): void {
    if (this.running) throw new Error("InvalidStateError");
    this.running = true;
    this.starts++;
    this.results = [];
    this.onstart?.();
  }
  stop(): void { if (this.running) setTimeout(() => this.end(), 50); }
  abort(): void { this.end(); }
  end(): void { this.running = false; this.onend?.(); }
  say(text: string, isFinal: boolean): void {
    const last = this.results[this.results.length - 1];
    if (last && !last.isFinal) this.results.pop();
    this.results.push({ transcript: text, isFinal });
    const list = this.results.map((r) => Object.assign([{ transcript: r.transcript }], { isFinal: r.isFinal }));
    this.onresult?.({ results: list });
  }
  fail(error: string): void { this.onerror?.({ error }); }
}

function setup() {
  const texts: { text: string; finalText: string }[] = [];
  const states: string[] = [];
  const errors: string[] = [];
  const listener = createListener({
    lang: "en-IN",
    Recognition: FakeRecognition,
    cumulative: false,
    onText: (text, finalText) => texts.push({ text, finalText }),
    onState: (state) => states.push(state),
    onError: (kind) => errors.push(kind),
  });
  const rec = () => FakeRecognition.all[FakeRecognition.all.length - 1]!;
  const last = () => texts[texts.length - 1];
  return { listener, rec, last, states, errors };
}

beforeEach(() => { vi.useFakeTimers(); FakeRecognition.all = []; });
afterEach(() => vi.useRealTimers());

describe("the listener (REHEARSAL.md §4, §10.1)", () => {
  it("sends every final plus the current interim, and the finals alone", () => {
    const { listener, rec, last, states } = setup();
    listener.start();
    expect(states).toEqual(["starting", "listening"]);
    rec().say("good morning", true);
    rec().say("every class", false);
    expect(last()).toEqual({ text: "good morning every class", finalText: "good morning" });
  });

  it("keeps everything heard before a pause when it resumes", async () => {
    const { listener, rec, last, states } = setup();
    listener.start();
    rec().say("good morning every", true);
    rec().say("class in", false);
    listener.pause();
    await vi.advanceTimersByTimeAsync(100);
    expect(states[states.length - 1]).toBe("paused");
    listener.resume();
    rec().say("our college", true);
    expect(last()?.text).toBe("good morning every class in our college");
    expect(rec().starts).toBe(2);
  });

  it("never calls start() while a session is active, and restarts once after the browser ends one", async () => {
    const { listener, rec } = setup();
    listener.start();
    listener.resume();
    expect(rec().starts).toBe(1);
    rec().say("good morning", true);
    rec().end();
    await vi.advanceTimersByTimeAsync(250);
    expect(rec().starts).toBe(2);
    expect(FakeRecognition.all).toHaveLength(1);
  });

  it("stop() waits for a final result that arrives after it", async () => {
    const { listener, rec, last } = setup();
    listener.start();
    rec().say("and thank you", false);
    const stopped = listener.stop();
    rec().say("and thank you all", true);
    await vi.advanceTimersByTimeAsync(60);
    await stopped;
    expect(last()?.finalText).toBe("and thank you all");
  });

  it("a blocked microphone stops listening with that reason, and no-speech is ignored", async () => {
    const { listener, rec, errors, states } = setup();
    listener.start();
    rec().fail("no-speech");
    expect(errors).toEqual([]);
    rec().fail("not-allowed");
    rec().end();
    await vi.advanceTimersByTimeAsync(300);
    expect(errors).toEqual(["blocked"]);
    expect(states[states.length - 1]).toBe("stopped");
    expect(rec().starts).toBe(1);
  });

  it("the watchdog restarts a session that went quiet for 10 seconds", async () => {
    const { listener, rec } = setup();
    listener.start();
    await vi.advanceTimersByTimeAsync(10_000 + 260);
    expect(rec().starts).toBe(2);
  });

  it("says when the browser can't listen at all", () => {
    const errors: string[] = [];
    const listener = createListener({ lang: "en-IN", Recognition: null, cumulative: false, onText: () => undefined, onState: () => undefined, onError: (kind) => errors.push(kind) });
    listener.start();
    expect(errors).toEqual(["unsupported"]);
  });
});

// Switching to another tab or app: the run goes on (the developer's request, 13 Dec).
describe("the listener in a hidden tab", () => {
  let state: "visible" | "hidden" = "visible";
  const page = new EventTarget();
  const show = (next: "visible" | "hidden") => { state = next; page.dispatchEvent(new Event("visibilitychange")); };
  beforeEach(() => {
    state = "visible";
    vi.stubGlobal("document", Object.defineProperty(page, "visibilityState", { configurable: true, get: () => state }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("a recogniser error while hidden doesn't end the run: it restarts", async () => {
    const { listener, rec, errors, states } = setup();
    listener.start();
    show("hidden");
    rec().fail("network");
    rec().end();
    await vi.advanceTimersByTimeAsync(300);
    expect(errors).toEqual([]);
    expect(rec().starts).toBe(2);
    expect(states[states.length - 1]).toBe("listening");
  });

  it("a refused restart while hidden waits for the tab to come back", async () => {
    const { listener, rec, errors } = setup();
    listener.start();
    show("hidden");
    const refuse = rec().start.bind(rec());
    rec().start = () => { throw new Error("not allowed in the background"); };
    rec().end();
    await vi.advanceTimersByTimeAsync(2000);
    expect(errors).toEqual([]);
    rec().start = refuse;
    show("visible");
    expect(rec().starts).toBe(2);
  });

  it("a blocked microphone still ends it", () => {
    const { listener, rec, errors } = setup();
    listener.start();
    show("hidden");
    rec().fail("not-allowed");
    expect(errors).toEqual(["blocked"]);
  });
});
