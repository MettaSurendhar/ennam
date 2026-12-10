import { describe, expect, it } from "vitest";
import { deliveryMarks, judgeDelivery, PAUSE_MIN_MS, usualMsPerWord } from "./delivery";
import { buildScript } from "./script";
import type { WordState } from "./types";

const script = buildScript([
  { id: "s2", title: "Proxy attendance", text: "That is *proxy attendance*. / Roll call wastes time in every single class, // and at the end, ~the register is still wrong~." },
]);
const words = script.words;
const N = words.length;
const at = (raw: string): number => words.findIndex((w) => w.raw.replace(/[.,]$/, "") === raw);
const marks = deliveryMarks(script);
const allOk: WordState[] = new Array<WordState>(N).fill("ok");

/** Times for a read at `perWord` ms, with `pauseMs` before "and", and `slowPerWord` inside the slow phrase. */
function timed(perWord: number, pauseMs: number, slowPerWord: number): number[] {
  const t: number[] = [];
  let now = 0;
  for (let i = 0; i < N; i++) {
    if (i === at("and")) now += pauseMs;
    else if (i > 0) now += words[i]!.slow && words[i - 1]!.slow ? slowPerWord : perWord;
    t.push(now);
  }
  return t;
}

describe("delivery marks", () => {
  it("finds the full pause and the slow phrase", () => {
    expect(marks.pauses).toEqual([{ after: at("class"), before: at("and") }]);
    expect(marks.slows).toEqual([{ start: words.findIndex((w) => w.raw === "the" && w.slow), end: N - 1 }]);
  });
});

describe("judging delivery from timing", () => {
  it("a held pause and a slowed phrase are held", () => {
    const r = judgeDelivery(marks, timed(380, 900, 620), allOk);
    expect(r.pauses[0]).toMatchObject({ status: "held" });
    expect(r.slows[0]).toMatchObject({ status: "held" });
  });

  it("running through the dot and rushing the slow phrase are both rushed", () => {
    const r = judgeDelivery(marks, timed(380, 250, 380), allOk);
    expect(r.pauses[0]).toMatchObject({ status: "rushed", gapMs: 250 });
    expect(r.slows[0]?.status).toBe("rushed");
  });

  it("a pause is judged at the threshold", () => {
    expect(judgeDelivery(marks, timed(380, PAUSE_MIN_MS, 620), allOk).pauses[0]?.status).toBe("held");
    expect(judgeDelivery(marks, timed(380, PAUSE_MIN_MS - 1, 620), allOk).pauses[0]?.status).toBe("rushed");
  });

  it("nothing is judged before it's said, or when its words were missed", () => {
    const t = timed(380, 900, 620);
    const upToPause: (number | undefined)[] = t.map((x, i) => (i <= at("class") ? x : undefined));
    const states: WordState[] = words.map((_, i) => (i <= at("class") ? "ok" : "up"));
    expect(judgeDelivery(marks, upToPause, states).pauses[0]?.status).toBe("open");
    const missed = [...allOk];
    missed[at("and")] = "skip";
    expect(judgeDelivery(marks, t, missed).pauses[0]?.status).toBe("open");
    const missedSlow = [...allOk];
    missedSlow[at("register")] = "bad";
    expect(judgeDelivery(marks, t, missedSlow).slows[0]?.status).toBe("open");
  });

  it("your usual pace leaves breaths out, and needs a few words first", () => {
    expect(usualMsPerWord([0, 400, 800])).toBeNull();
    expect(usualMsPerWord([0, 400, 800, 3000, 3400, 3800, 4200])).toBe(400);
  });
});
