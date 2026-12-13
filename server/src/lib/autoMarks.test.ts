import { describe, expect, it } from "vitest";
import { hasMarks, markPart, markUnmarked } from "./autoMarks.js";
import { stripMarkup, validateMarkup } from "./markup.js";
import type { Flow } from "../llm/schema.js";

// The developer's hand-edited opening (13 Dec), which reached the Flow with no marks.
const OPENING = "Would you believe me if I said that what every team in this room needs right now, to really win, is one app? And it takes about as long as a cup of coffee. Yes. It's Ennam. Ennam means thought in Tamil. You speak, Ennam shapes your speech, and then it helps you rehearse it.";

describe("marks for a part that has none", () => {
  it("adds pauses and stress, and never changes a word", () => {
    const marked = markPart(OPENING, ["Ennam", "hackathon"], { endPause: true });
    expect(hasMarks(marked)).toBe(true);
    expect(validateMarkup(marked).ok).toBe(true);
    expect(stripMarkup(marked)).toBe(stripMarkup(OPENING));
    // A dot after the question and after each punch line, new lines between the others, the term stressed once,
    // the closing words slowed, and a dot at the end of the opening.
    expect(marked).toContain("is one app? // And it takes");
    expect(marked).toContain("coffee. / Yes. // It's *Ennam*. // Ennam means");
    expect(marked.match(/\*Ennam\*/g)).toHaveLength(1);
    expect(marked.endsWith("helps you ~rehearse it~. //")).toBe(true);
  });

  it("pauses at one comma only in a long sentence, after a few words, and never inside a list of names", () => {
    const marked = markPart("First you speak in any language you like, and Ennam listens for who is listening, how long you have and what you must say.", []);
    expect(marked).toContain("like, / and Ennam");
    expect(marked.match(/ \/ /g)).toHaveLength(1);
    expect(markPart("Yes, it works.", [])).not.toContain("/");
    expect(markPart("You just talk, in Tamil, Tanglish, Hindi, Hinglish or broken English, the way you think.", [])).toContain("Hindi, Hinglish or broken English, / the way");
  });

  it("slows the closing words of the part, never inside a stress", () => {
    expect(markPart("And if you want a change, just say it. Only that part changes.", [])).toBe("And if you want a change, just say it. / Only that ~part changes~.");
    expect(markPart("Say it to the judges.", ["the judges"])).toBe("Say it to *the judges*.");
  });

  it("stresses a number with its unit when no term is in the part", () => {
    expect(markPart("We tested it with 60 students. It worked.", ["Ennam"])).toBe("We tested it with *60 students*. / It worked.");
  });

  it("leaves a part that already has marks as it is", () => {
    expect(markPart("I built *Ennam* for us. / It listens.", ["Ennam"])).toBe("I built *Ennam* for us. / It listens.");
    expect(hasMarks("a plain sentence, with a comma.")).toBe(false);
    expect(hasMarks("one // two")).toBe(true);
  });

  it("marks only the parts without marks, and says which", () => {
    const flow = {
      title: "T", language: "en", target_seconds: 60, key_terms: ["Ennam"], questions: [], flags: [],
      segments: [
        { id: "s1", kind: "opening", title: "Opening", text: OPENING },
        { id: "s2", kind: "point", title: "Point", text: "I built *Ennam*. / It listens." },
      ],
    } as unknown as Flow;
    const out = markUnmarked(flow);
    expect(out.marked).toEqual([1]);
    expect(hasMarks(out.flow.segments[0]!.text)).toBe(true);
    expect(out.flow.segments[1]!.text).toBe("I built *Ennam*. / It listens.");
  });
});
