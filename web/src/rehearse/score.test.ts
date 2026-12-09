import { describe, expect, it } from "vitest";
import studentTalk from "../../../server/src/seed/student-talk.json";
import { PLAN_WPM } from "./normalize";
import { matchHeard } from "./matcher";
import { buildScript } from "./script";
import { focusTarget, scoreRun, talkLanguage } from "./score";
import { SEGMENTS, TERMS, W, allPlain, plain, said, script } from "./testFixtures";

// Self-tests 19–25 of docs/reference/listen-engine.js.
describe("the score", () => {
  it("a perfect, on-time run scores 100", () => {
    const r = matchHeard(W, said(allPlain()));
    const secs = (r.spoken / 140) * 60;
    const out = scoreRun({ script, states: r.states, spoken: r.spoken, fillers: r.fillers, elapsedSec: secs, targetSec: secs, keyTerms: TERMS });
    expect(out.score).toBe(100);
    expect(out.verdict).toBe("Ready to present.");
    expect(out.remarks[0]?.good).toBe(true);
  });

  it("skipped key terms, rushing and fillers each cost points, with reasons", () => {
    const heard = said(`${plain(0)} ${plain(1)} um so we built a QR code attendance app the app checks each student's college ID before it marks them present and every scan is stored um basically we tested it with 60 students in one real class every student was marked with zero proxy entries`);
    const r = matchHeard(W, heard);
    const out = scoreRun({ script, states: r.states, spoken: r.spoken, fillers: r.fillers, elapsedSec: 30, targetSec: 60, keyTerms: TERMS, lang: "ta", prevScore: 58, audience: "Professors" });
    expect(out.score).toBeLessThan(80);
    expect(out.score).toBeGreaterThan(30);
    expect(out.keyTerms.filter((t) => !t.said).map((t) => t.term)).toEqual(["Node.js", "MongoDB", "under one minute"]);
    expect(out.wpm).toBeGreaterThan(165);
    expect(out.fillers.total).toBe(3);
    expect(out.slips.length).toBeGreaterThanOrEqual(2);
    expect(out.motivation.startsWith(`58 → ${out.score}. `)).toBe(true);
    expect(out.remarks.length).toBeLessThanOrEqual(3);
  });

  it("a must-say term counts if any occurrence was said in full", () => {
    const qr = buildScript([{ id: "s1", title: "T", text: "So we built a QR code attendance app. The teacher shows a QR code on the screen." }], ["QR code"]);
    const r = matchHeard(qr.words, said("so we built an attendance app the teacher shows a qr code on the screen"));
    const out = scoreRun({ script: qr, states: r.states, spoken: r.spoken, fillers: [], elapsedSec: 8, targetSec: 8, keyTerms: ["QR code"] });
    expect(out.keyTerms[0]?.said).toBe(true);
  });

  it("words never reached count as missed when the run stops early", () => {
    const r = matchHeard(W, said(plain(0)));
    const out = scoreRun({ script, states: r.states, spoken: r.spoken, fillers: r.fillers, elapsedSec: 12, targetSec: 60 });
    expect(out.coverage).toBeLessThan(0.4);
    expect(out.max.accuracy).toBe(55);
  });

  it("score bands: pace, fluency and timing edges, and runs too short to judge pace", () => {
    const one = buildScript([{ id: "s1", title: "T", text: "Revenue grew strongly this quarter." }]);
    const r = matchHeard(one.words, said("revenue grew strongly this quarter"));
    const base = { script: one, states: r.states, fillers: [] as string[], targetSec: 60 };
    expect(scoreRun({ ...base, spoken: 165, elapsedSec: 60 }).parts.pace).toBe(15);
    expect(scoreRun({ ...base, spoken: 190, elapsedSec: 60 }).parts.pace).toBe(7.5);
    expect(scoreRun({ ...base, spoken: 140, elapsedSec: 60, fillers: ["um"] }).parts.fluency).toBe(15);
    expect(scoreRun({ ...base, spoken: 140, elapsedSec: 60, fillers: ["um", "um", "um", "um", "um", "um"] }).parts.fluency).toBe(0);
    expect(scoreRun({ ...base, spoken: 140, elapsedSec: 69 }).parts.timing).toBe(15);
    expect(scoreRun({ ...base, spoken: 140, elapsedSec: 90 }).parts.timing).toBe(0);
    const short = scoreRun({ ...base, spoken: 5, elapsedSec: 2 });
    expect(short.wpm).toBeNull();
    expect(short.parts.pace).toBe(15);
    expect(scoreRun({ ...base, spoken: 900, elapsedSec: 60 }).wpm).toBeLessThanOrEqual(400);
  });

  it("a focus run targets its own length, and a talk with no target uses its length", () => {
    const one = buildScript([SEGMENTS[3]!], TERMS);
    expect(focusTarget(one)).toBe(Math.round((one.words.length / PLAN_WPM) * 60));
    const r = matchHeard(one.words, said(plain(3)));
    const out = scoreRun({ script: one, states: r.states, spoken: r.spoken, fillers: [], elapsedSec: focusTarget(one), targetSec: null });
    expect(Number.isFinite(out.score)).toBe(true);
    expect(out.parts.timing).toBe(15);
  });
});

// docs/REHEARSAL.md §10.1 additions.
describe("talkLanguage", () => {
  it("Tamil script is ta", () => {
    expect(talkLanguage("எங்கள் கல்லூரியில் ஒவ்வொரு வகுப்பும்")).toBe("ta");
  });

  it("Kavya's Tanglish brief is ta", () => {
    expect(talkLanguage(studentTalk.transcript)).toBe("ta");
  });

  it("an English brief is en, even with one or two look-alike words", () => {
    expect(talkLanguage("I need a two minute update for my team about the sprint. We shipped login and the payment retry.")).toBe("en");
    expect(talkLanguage("Our naan bakery app is in Pune.")).toBe("en");
  });
});
