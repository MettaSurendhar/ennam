import { describe, expect, it } from "vitest";
import { groqLang, browserLang } from "../prepare/briefLanguage";
import { matchHeard } from "./matcher";
import { scoreRun, talkLanguage } from "./score";
import { TERMS, W, plain, said, script } from "./testFixtures";

describe("a Hindi or Hinglish brief", () => {
  it("is found from Devanagari, or from 3+ Hinglish words", () => {
    expect(talkLanguage("मुझे प्रिंसिपल के सामने दो मिनट का टॉक देना है")).toBe("hi");
    expect(talkLanguage("Mujhe principal ke saamne ek talk deni hai, hamari app ke baare mein.")).toBe("hi");
    expect(talkLanguage("Principal kitta namma app pathi oru talk venum, adhu enna pannudhu nu.")).toBe("ta");
    expect(talkLanguage("I need a talk about our app for the principal.")).toBe("en");
  });

  it("gets the report's line in Hinglish", () => {
    const r = matchHeard(W, said(plain(0)));
    const out = scoreRun({ script, states: r.states, spoken: r.spoken, fillers: r.fillers, elapsedSec: 20, targetSec: 60, keyTerms: TERMS, lang: "hi" });
    expect(out.motivation).toMatch(/practise kijiye/);
  });

  it("can be picked on the recorder, written down in English letters", () => {
    expect(groqLang("hi-IN")).toBe("hi-Latn");
    expect(browserLang("hi-IN")).toBe("hi-IN");
  });
});
