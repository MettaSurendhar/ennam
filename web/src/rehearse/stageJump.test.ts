import { describe, expect, it } from "vitest";
import { matchHeard } from "./matcher";
import { heardTokens } from "./normalize";
import { buildScript, lineStartsOf } from "./script";

// The developer's run (12 Dec): they jumped ahead to the next part, the browser heard two words of it
// ("search platform"), and the marker stayed on "now" until a third word came.
const script = buildScript([
  { id: "s1", title: "Projects", text: "During my latest internship at Invisible Cloud Solutions I created Janus, a query converter that runs as a Chrome extension, and Argus, a Kubernetes incident diagnosis agent now forming a research benchmark." },
  { id: "s2", title: "Results", text: "I designed a 1,000-question evaluation set for a RAG search platform, cutting its error rate from 30% to 5% with prompt optimization and file tagging." },
], []);
const { words } = script;
const at = (raw: string): number => words.findIndex((w) => w.raw.replace(/[.,]/g, "") === raw);
const view = (heard: string) =>
  matchHeard(words, heardTokens(heard), { lineStarts: lineStartsOf(script), soundAlike: true, swaps: true, stage: true });
const SAID = "during my latest internship at invisible cloud solutions i created janus a query converter that runs as a chrome extension and argus a kubernetes incident diagnosis agent";

describe("the stage marker catches up on two words further ahead", () => {
  it("two distinctive words heard in a row, beyond the window, move the marker past them", () => {
    const m = view(`${SAID} a search platform`);
    expect(m.pos).toBe(at("now")); // the judgement still waits for a third word
    expect(m.ahead).toBe(at("platform") + 1);
    expect(m.shown?.[at("search")]).toBe("ok");
    expect(m.shown?.[at("platform")]).toBe("ok");
    for (const w of ["forming", "research", "benchmark", "evaluation"]) expect(m.shown?.[at(w)]).not.toBe("ok");
  });

  it("once the next word comes, the matcher catches up to the same place", () => {
    const m = view(`${SAID} a search platform cutting its error`);
    expect(m.pos).toBe(at("error") + 1);
  });

  it("small or common words don't jump it", () => {
    const m = view(`${SAID} for a`);
    expect(m.ahead).toBe(at("now"));
  });

  it("a single far word doesn't jump it", () => {
    const m = view(`${SAID} platform`);
    expect(m.ahead).toBe(at("now"));
  });

  it("without the stage option nothing changes", () => {
    const m = matchHeard(words, heardTokens(`${SAID} a search platform`), { lineStarts: lineStartsOf(script), soundAlike: true, swaps: true });
    expect(m.ahead).toBeUndefined();
    expect(m.pos).toBe(at("now"));
  });
});
