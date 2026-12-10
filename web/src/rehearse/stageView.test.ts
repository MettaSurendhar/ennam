import { describe, expect, it } from "vitest";
import { matchHeard } from "./matcher";
import { heardTokens } from "./normalize";
import { buildScript } from "./script";

// What the live stage shows (REHEARSAL.md §7.1): "You are here" on your next word, gold on words said.
const { words } = buildScript([{
  id: "s1", title: "T",
  text: "And at the end, the register is still wrong. So we built a QR code attendance app. The teacher shows a QR code on the screen.",
}], []);
const at = (raw: string): number => words.findIndex((w) => w.raw.replace(/[.,]/g, "") === raw);
const view = (heard: string) => matchHeard(words, heardTokens(heard), { soundAlike: true, swaps: true, stage: true });
const START = "and at the end the register is still";

describe("the live stage view", () => {
  it("a misheard word doesn't hold the marker back: the next words heard move it on", () => {
    const m = view(`${START} from so we`);
    expect(m.pos).toBe(at("wrong")); // the matcher still waits
    expect(m.ahead).toBe(at("built"));
    for (const w of ["wrong", "So", "we"]) expect(m.shown?.[at(w)]).toBe("ok");
  });

  it("a far word heard moves the marker past it; once accepted, the misheard words between stay gold", () => {
    const waiting = view(`${START} from so we will code`);
    expect(waiting.ahead).toBe(at("code") + 1);
    const accepted = view(`${START} from so we will code attendance`);
    expect(accepted.pos).toBe(at("attendance") + 1);
    for (const w of ["wrong", "built", "QR", "code"]) expect(accepted.shown?.[at(w)]).toBe("ok");
    expect(accepted.states[at("built")]).toBe("bad"); // the report's judgement is unchanged
  });

  it("a phrase really skipped stays unsaid behind the marker", () => {
    const m = view(`${START} wrong the teacher shows a`);
    expect(m.pos).toBe(at("shows") + 2);
    for (const w of ["built", "attendance", "app"]) expect(m.shown?.[at(w)]).toBe("bad");
  });

  it("re-reading a line holds the marker at your next new word", () => {
    const m = view(`${START} and at the end the register`);
    expect(m.pos).toBe(at("wrong"));
    expect(m.ahead).toBe(at("wrong"));
  });

  it("without the stage option the result is the reference's, unchanged", () => {
    const m = matchHeard(words, heardTokens(`${START} from so we`), { soundAlike: true, swaps: true });
    expect(m.shown).toBeUndefined();
    expect(m.ahead).toBeUndefined();
  });
});
