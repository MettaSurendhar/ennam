import { describe, expect, it } from "vitest";
import { HINGLISH_PROMPT, whisperRequest } from "../stt/groq.js";
import { numbersIn, unsupportedNumbers } from "./checks.js";
import type { Flow } from "./schema.js";
import { resolveTargets } from "./scope.js";

const talk = (): Flow => ({
  title: "Sprint update",
  language: "en",
  target_seconds: 60,
  segments: ["Opening", "Login", "Payments", "Next steps", "Closing"].map((title, i) => ({
    id: `s${i + 1}`,
    kind: i === 0 ? "opening" : i === 4 ? "closing" : "point",
    title,
    text: `${title} text.`,
    slide_hint: null,
    delivery: { pace: "normal", cue: "Steady." },
  })),
  questions: [],
  flags: [],
});

describe("Hindi and Hinglish briefs", () => {
  it("sends a Hinglish recording to Whisper as English letters with a Hinglish style prompt", () => {
    expect(whisperRequest("hi-Latn")).toEqual({ language: "en", prompt: HINGLISH_PROMPT });
    expect(/[^\x20-\x7e]/.test(HINGLISH_PROMPT)).toBe(false);
    expect(HINGLISH_PROMPT.split(/\s+/).length).toBeLessThan(100);
  });

  it("reads Hinglish and Hindi number words in the sources, with their units", () => {
    expect(numbersIn("pachaas students aur paanch teachers", { sourceWords: true }).map((n) => n.value)).toEqual(["50", "5"]);
    expect(numbersIn("कक्षा में पचास छात्र और दस शिक्षक", { sourceWords: true }).map((n) => n.value)).toEqual(["50", "10"]);
    expect(numbersIn("bees pratishat growth", { sourceWords: true })).toEqual([{ value: "20", unit: "percent" }]);
  });

  it("lets a talk use a number the speaker said in Hindi, and flags one they didn't", () => {
    expect(unsupportedNumbers("We tested it with 50 students.", ["Humne pachaas students ke saath test kiya."])).toEqual([]);
    expect(unsupportedNumbers("We tested it with 50 students.", ["हमने पचास छात्रों के साथ टेस्ट किया।"])).toEqual([]);
    expect(unsupportedNumbers("We tested it with 80 students.", ["Humne pachaas students ke saath test kiya."])).toEqual(["80"]);
  });

  it("leaves out Hinglish words that mostly mean something else", () => {
    expect(numbersIn("demo do, team ke saath", { sourceWords: true })).toEqual([]);
    expect(numbersIn("teen baar retry", { sourceWords: true }).map((n) => n.value)).toEqual(["3"]);
  });

  it("finds the part a Hinglish or Hindi fix names", () => {
    const flow = talk();
    expect(resolveTargets("dusra part thoda chhota karo", flow, null)).toEqual({ kind: "parts", ids: ["s2"] });
    expect(resolveTargets("teesra point mein example daalo", flow, null)).toEqual({ kind: "parts", ids: ["s3"] });
    expect(resolveTargets("aakhri line strong banao", flow, null)).toEqual({ kind: "parts", ids: ["s5"] });
    expect(resolveTargets("शुरुआत में एक सवाल पूछो", flow, null)).toEqual({ kind: "parts", ids: ["s1"] });
    expect(resolveTargets("pehle wala version accha tha, simple karo", flow, null)).toEqual({ kind: "whole", structure: false });
  });
});
