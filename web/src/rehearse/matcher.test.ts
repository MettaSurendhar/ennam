import { describe, expect, it } from "vitest";
import { displayState, matchHeard } from "./matcher";
import { buildScript } from "./script";
import { scoreRun } from "./score";
import { W, allPlain, idx, idxIn, plain, said, script, segStart, stateOf } from "./testFixtures";

const reds = (states: string[]): number => states.filter((s) => s === "bad").length;

// Self-tests 4–17 of docs/reference/listen-engine.js.
describe("the matcher", () => {
  it("a perfect read leaves nothing red", () => {
    const r = matchHeard(W, said(allPlain()));
    expect(r.pos).toBe(W.length);
    expect(reds(r.states)).toBe(0);
  });

  it("recogniser forms still match: digits, joined words, spelled acronyms, near spellings", () => {
    const r = matchHeard(W, said(`${plain(0)} ${plain(1)} so we built a q r code attendence app the app checks each students college i d before it marks them present it runs on node js and every scan is stored in mongo db we tested it with sixty students in one real class every student was marked in under 1 minute with zero proxy entries`));
    expect(reds(r.states), `bad: ${W.filter((_, i) => r.states[i] === "bad").map((w) => w.raw).join(", ")}`).toBe(0);
    const otp = buildScript([{ id: "s1", title: "T", text: "We finished login with OTP and the payment retry." }], ["OTP"]);
    const r2 = matchHeard(otp.words, said("we finished login with o t p and the payment retry"));
    expect(reds(r2.states)).toBe(0);
  });

  it("skipping a phrase turns its content words red, small words never", () => {
    const r = matchHeard(W, said(`${plain(0)} ${plain(1)} So we built a QR code attendance app. The app checks each student's college ID before it marks them present. And every scan is stored in MongoDB.`));
    const s3 = segStart("s3");
    expect(stateOf(r, "runs", s3)).toBe("bad");
    expect(stateOf(r, "Node.js", s3)).toBe("bad");
    expect(stateOf(r, "on", s3)).toBe("skip");
    expect(stateOf(r, "MongoDB", s3)).toBe("ok");
  });

  it('skipping "not" is a miss: negations are always judged', () => {
    const r = matchHeard(W, said("good morning every class in our college starts with five minutes of roll call and some students answer for friends who are even there that is proxy attendance"));
    expect(stateOf(r, "not")).toBe("bad");
  });

  it("fillers are counted and never matched", () => {
    const r = matchHeard(W, said("good morning um every class basically in our college"));
    expect(r.fillers).toEqual(["um", "basically"]);
    expect(stateOf(r, "college")).toBe("ok");
  });

  it("a big jump waits for the next word to confirm it", () => {
    const waiting = matchHeard(W, said("good morning every class in our college starts with five minutes of roll call and some friends"));
    expect(stateOf(waiting, "students")).toBe("up");
    const confirmed = matchHeard(W, said("good morning every class in our college starts with five minutes of roll call and some friends who are"));
    expect(stateOf(confirmed, "students")).toBe("bad");
    expect(stateOf(confirmed, "answer")).toBe("bad");
    expect(stateOf(confirmed, "friends")).toBe("ok");
  });

  it("saying a red word again repairs it, even when the recogniser splits it", () => {
    const r = matchHeard(W, said("good morning every class in our college starts with five minutes of roll call and some friends who are not even there students answer"));
    expect(stateOf(r, "students")).toBe("ok");
    expect(stateOf(r, "answer")).toBe("ok");
    const s3 = segStart("s3");
    const r2 = matchHeard(W, said(`${plain(0)} ${plain(1)} So we built a QR code attendance app. The app checks each student's college ID before it marks them present. And every scan is stored in MongoDB. node js`));
    expect(stateOf(r2, "Node.js", s3)).toBe("ok");
  });

  it("re-reading the part just finished does not jump ahead into the next one", () => {
    const r = matchHeard(W, said(`${plain(0)} every class in our college starts with five minutes of roll call and some students answer for friends`));
    expect(stateOf(r, "proxy")).toBe("up");
    expect(stateOf(r, "attendance", segStart("s2"))).toBe("up");
    expect(reds(r.states)).toBe(0);
    const more = matchHeard(W, said(`${plain(0)} every class in our college starts with five minutes of roll call ${plain(1)}`));
    expect(reds(more.states)).toBe(0);
  });

  it("a phrase repeated nearby still lets a real skip jump ahead", () => {
    const qr = buildScript([{ id: "s1", title: "T", text: "So we built a QR code attendance app. The teacher shows a QR code on the screen, students scan it with their phones." }], ["QR code"]);
    const r = matchHeard(qr.words, said("so we built a qr code attendance app qr code on the screen students scan it with their phones"));
    expect(r.states[idxIn(qr.words, "teacher")]).toBe("bad");
    expect(r.states[idxIn(qr.words, "shows")]).toBe("bad");
    expect(r.states[idxIn(qr.words, "QR", 5)]).toBe("ok");
    expect(r.states[idxIn(qr.words, "phones")]).toBe("ok");
  });

  it("a skipped part re-syncs on a 3-word run, even after ad-libbing", () => {
    const r = matchHeard(W, said(`${plain(0)} honestly nobody likes doing it daily so we built a QR code attendance app`));
    const s2 = W.filter((w) => w.segmentId === "s2" && !w.small);
    expect(s2.every((w) => r.states[w.i] === "bad")).toBe(true);
    expect(stateOf(r, "built")).toBe("ok");
  });

  it("skipping the end of a part never reddens the start of the next one", () => {
    const r = matchHeard(W, said(`${plain(0)} That is proxy attendance. Roll call wastes time in every single class, So we built a QR code attendance app`));
    expect(stateOf(r, "register")).toBe("bad");
    expect(stateOf(r, "wrong")).toBe("bad");
    expect(stateOf(r, "built")).toBe("ok");
    expect(stateOf(r, "QR")).toBe("ok");
  });

  it("skipping a sentence longer than the window keeps what follows gold", () => {
    const before = `${plain(0)} ${plain(1)} ${plain(2)}`;
    const r = matchHeard(W, said(`${before} We tested it with 60 students in one real class. with zero proxy entries`));
    const s4 = segStart("s4");
    expect(stateOf(r, "marked", s4)).toBe("bad");
    expect(stateOf(r, "minute", s4)).toBe("bad");
    expect(stateOf(r, "zero", s4)).toBe("ok");
    expect(stateOf(r, "entries", s4)).toBe("ok");
  });

  it("a filler inside the words after a skip does not block the re-sync", () => {
    const before = `${plain(0)} ${plain(1)} ${plain(2)}`;
    const r = matchHeard(W, said(`${before} We tested it with 60 students in one real class. with um zero proxy entries`));
    expect(stateOf(r, "zero", segStart("s4"))).toBe("ok");
    expect(r.fillers).toEqual(["um"]);
  });

  it("a unit word is matched when the script expects it, even while re-syncing", () => {
    const p = buildScript([{ id: "s1", title: "T", text: "Our model is still learning from new photos every week. It has reached 91 percent accuracy on the test set." }]);
    const r = matchHeard(p.words, said("our model is still learning it has reached 91 percent accuracy on the test set"));
    expect(r.states[idxIn(p.words, "percent")]).toBe("ok");
    expect(r.states[idxIn(p.words, "photos")]).toBe("bad");
  });

  it("a skipped phrase shows as one red run, and its slip starts where the speaker would", () => {
    const r = matchHeard(W, said(`${plain(0)} That is proxy attendance. Roll call wastes time in every single class, So we built a QR code attendance app`));
    const andAt = idx("and", segStart("s2"));
    expect(r.states[andAt]).toBe("skip");
    expect(displayState(r.states, W, andAt)).toBe("bad");
    expect(displayState(r.states, W, idx("each"))).toBe("up");
    const out = scoreRun({ script, states: r.states, spoken: r.spoken, fillers: r.fillers, elapsedSec: 30, targetSec: 30 });
    expect(out.slips.find((s) => s.segmentId === "s2")?.text).toBe("and at the end, the register is still wrong");
  });
});
