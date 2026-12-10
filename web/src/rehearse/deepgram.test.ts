import { describe, expect, it } from "vitest";
import { deliveryMarks, judgeDelivery } from "./delivery";
import { LiveTranscript, listenAddress, vocabulary, type TimedWord } from "./deepgramResults";
import { buildScript } from "./script";
import { idx, plain, script, TERMS, W } from "./testFixtures";
import { WordClock } from "./wordTimes";

const results = (isFinal: boolean, words: [string, number, number][]): unknown => ({
  type: "Results",
  is_final: isFinal,
  channel: { alternatives: [{ transcript: words.map((w) => w[0]).join(" "), words: words.map(([word, start, end]) => ({ word, start, end, confidence: 0.9 })) }] },
});

describe("the Deepgram streaming address", () => {
  it("asks for 16 kHz mono PCM, live guesses, and the talk's vocabulary", () => {
    const url = new URL(listenAddress({ listenUrl: "wss://api.deepgram.com/v1/listen", model: "nova-3", language: "en-IN" }, ["QR code", "MongoDB"]));
    expect(url.origin + url.pathname).toBe("wss://api.deepgram.com/v1/listen");
    const q = url.searchParams;
    expect([q.get("model"), q.get("language"), q.get("encoding"), q.get("sample_rate"), q.get("channels"), q.get("interim_results")])
      .toEqual(["nova-3", "en-IN", "linear16", "16000", "1", "true"]);
    expect(q.getAll("keyterm")).toEqual(["QR code", "MongoDB"]);
  });
});

describe("the vocabulary Deepgram listens for", () => {
  it("has the must-say terms first, then the talk's own content words once each, without punctuation", () => {
    const v = vocabulary(script, TERMS);
    expect(v.slice(0, TERMS.length)).toEqual(TERMS);
    expect(v).toContain("attendance");
    expect(v.filter((t) => t.toLowerCase() === "mongodb")).toHaveLength(1);
    expect(v.some((t) => /[.,]$/.test(t))).toBe(false);
    expect(v).not.toContain("the");
  });

  it("stays within Deepgram's limit of 100 terms", () => {
    const long = buildScript([{ id: "s1", title: "x", text: Array.from({ length: 300 }, (_, i) => `wordnumber${i}`).join(" ") }]);
    expect(vocabulary(long, [])).toHaveLength(100);
  });
});

describe("reading Deepgram's live results", () => {
  it("shows the latest guess after the settled words, and replaces it when it settles", () => {
    const t = new LiveTranscript();
    expect(t.apply(results(false, [["good", 0.1, 0.3]]))).toBe(true);
    expect([t.text(), t.finalText()]).toEqual(["good", ""]);
    t.apply(results(true, [["good", 0.1, 0.3], ["morning", 0.35, 0.7]]));
    t.apply(results(false, [["every", 1.6, 1.8]]));
    expect([t.text(), t.finalText()]).toEqual(["good morning every", "good morning"]);
    expect(t.finals).toEqual([{ word: "good", startMs: 100, endMs: 300 }, { word: "morning", startMs: 350, endMs: 700 }]);
  });

  it("ignores other messages, and a repeated guess changes nothing", () => {
    const t = new LiveTranscript();
    expect(t.apply({ type: "Metadata" })).toBe(false);
    expect(t.apply({ type: "SpeechStarted" })).toBe(false);
    expect(t.apply("not json")).toBe(false);
    t.apply(results(false, [["good", 0.1, 0.3]]));
    expect(t.apply(results(false, [["good", 0.1, 0.32]]))).toBe(false);
  });

  it("an empty final for a stretch of silence changes nothing", () => {
    const t = new LiveTranscript();
    t.apply(results(true, [["good", 0.1, 0.3]]));
    expect(t.apply(results(true, []))).toBe(false);
  });
});

/** The opening read at 300 ms a word, with a gap before "Every" (the "//" after "Good morning."). */
function readOpening(gapMs: number): TimedWord[] {
  const out: TimedWord[] = [];
  let now = 0;
  for (const word of plain(0).split(" ")) {
    if (word === "Every") now += gapMs;
    out.push({ word: word.toLowerCase().replace(/[.,]/g, ""), startMs: now, endMs: now + 250 });
    now += 300;
  }
  return out;
}

describe("word times from the audio", () => {
  it("each script word gets the time it was said", () => {
    const heard = readOpening(0);
    const times = new WordClock(W).update(heard);
    expect(times.saidAt[idx("Good")]).toBe(0);
    expect(times.saidAt[idx("morning")]).toBe(300);
    expect(times.endAt[idx("morning")]).toBe(550);
    const roll = heard.find((w) => w.word === "roll")!;
    expect(times.saidAt[idx("roll")]).toBe(roll.startMs);
  });

  it("new settled words are added to the times already found", () => {
    const heard = readOpening(0);
    const clock = new WordClock(W);
    clock.update(heard.slice(0, 4));
    const times = clock.update(heard);
    expect(times.saidAt[idx("Good")]).toBe(0);
    expect(times.saidAt[idx("college")]).toBe(heard.find((w) => w.word === "college")!.startMs);
  });

  it("a pause is timed from the end of the line's last word to the start of the next", () => {
    const opening = buildScript([{ id: "s1", title: "Opening", text: "Good morning. // Every class in our college starts with roll call." }]);
    const marks = deliveryMarks(opening);
    const heardWith = (gapMs: number): TimedWord[] =>
      ["good", "morning", "every", "class", "in", "our", "college", "starts", "with", "roll", "call"].map((word, i) => {
        const start = i * 300 + (i >= 2 ? gapMs : 0);
        return { word, startMs: start, endMs: start + 250 };
      });
    const judge = (gapMs: number) => {
      const times = new WordClock(opening.words).update(heardWith(gapMs));
      const states = opening.words.map(() => "ok" as const);
      return judgeDelivery(marks, times.saidAt, states, times.endAt).pauses[0];
    };
    // "morning" to "Every" is 700 ms start to start, but the silence between them is only 450 ms: rushed.
    expect(judge(400)).toMatchObject({ status: "rushed", gapMs: 450 });
    expect(judge(700)).toMatchObject({ status: "held", gapMs: 750 });
  });
});
