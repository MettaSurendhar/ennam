// The demo's journey (the developer's 13 steps): speak a brief, draft, fix by voice, edit by hand, hear a
// part, practise the Flow, rehearse half the talk with a line skipped, and open the report.
import { button, field, part, type Stage } from "./director";
import { loadClip, say } from "./voice";

/** What the demo changes by hand in part 5: Ennam's closing told the judges to "face the judges". */
export const EDIT = { part: 5, from: "Next time you face the *judges*, try the Ennam app", to: "*Judges*, try the Ennam app for your own next talk" };

const onPage = (step: string): boolean => location.hash.includes(`/${step}`);

export async function playDemo(s: Stage): Promise<void> {
  void loadClip("brief"); void loadClip("fix"); void loadClip("run");

  // 1–2. Prepare: speak the brief; Ennam writes it down and reads it.
  s.caption("1 · Tell Ennam about your talk, in any language");
  await s.waitFor(() => onPage("prepare"));
  await s.sleep(900);
  await s.press(await s.waitFor(() => button("Start speaking")));
  await say("brief");
  await s.sleep(400);
  await s.press(await s.waitFor(() => button("Stop recording")));
  s.caption("2 · Ennam understands: who it's for, how long, the words to say");
  await s.waitFor(() => document.querySelector("#understood .chip, #understood .chips, #understood li"), 30_000);
  await s.moveTo(await s.waitFor(() => document.querySelector("#understood")));
  await s.sleep(2600);

  // 3. Draft the talk.
  s.caption("3 · Ennam drafts an English talk");
  await s.press(await s.waitFor(() => button(/^(Draft my talk|Draft it again)$/)));
  await s.waitFor(() => onPage("draft") && part(1), 30_000);
  await s.sleep(1800);

  // 4–5. A fix by voice on part 1, then Apply.
  s.caption("4 · Change a part by voice");
  // Fix starts listening by itself.
  await s.press(await s.waitFor(() => part(1)?.querySelector<HTMLButtonElement>("button[title='Change this part']")));
  await s.waitFor(() => button(/^Stop, /));
  await say("fix");
  await s.sleep(300);
  await s.press(await s.waitFor(() => button(/^Stop, /)));
  await s.waitFor(() => (field("Change the talk") as HTMLInputElement | null)?.value.trim());
  await s.sleep(700);
  s.caption("5 · Apply: Ennam rewrites only that part");
  await s.press(await s.waitFor(() => button("Apply")));
  await s.waitFor(() => document.querySelector(".receipt"), 30_000);
  await s.moveTo(await s.waitFor(() => part(1)));
  await s.sleep(2200);

  // 6. Edit part 4 by hand.
  s.caption("6 · Or change the words yourself");
  await s.press(await s.waitFor(() => button(`Edit part ${EDIT.part}`)));
  const box = await s.waitFor(() => field(`Your words for part ${EDIT.part}`)) as HTMLTextAreaElement;
  const at = box.value.indexOf(EDIT.from);
  if (at >= 0) {
    box.focus();
    box.setSelectionRange(at, at + EDIT.from.length);
    await s.sleep(900);
    await s.type(box, EDIT.to);
  }
  await s.sleep(500);
  await s.press(await s.waitFor(() => button("Save", part(EDIT.part)!)));
  await s.waitFor(() => !field(`Your words for part ${EDIT.part}`));
  await s.sleep(1200);

  // 7. Hear part 3 in the model voice.
  s.caption("7 · Hear how a part sounds");
  await s.press(await s.waitFor(() => button("Hear part 3")));
  await s.sleep(1500);
  await s.waitFor(() => button("Hear part 3"), 40_000);
  await s.sleep(600);

  // 8–9. The Flow: hear a part, read down the marks, then rehearse.
  s.caption("8 · The Flow: your talk, marked for how to say it");
  await s.press(await s.waitFor(() => button("Practise the flow")));
  await s.waitFor(() => onPage("flow") && part(1));
  await s.sleep(1000);
  await s.press(await s.waitFor(() => button("Hear part 1")));
  await s.sleep(1500);
  await s.waitFor(() => button("Hear part 1"), 30_000);
  for (const n of [2, 3, 4, 5]) {
    const p = part(n);
    if (p) { p.scrollIntoView({ block: "center", behavior: "smooth" }); await s.sleep(1300); }
  }
  s.caption("9 · Rehearse: Ennam listens");
  await s.press(await s.waitFor(() => button("Start rehearsal")));

  // 10–11. Rehearse: say half the talk, skip a line, then Stop and score.
  await s.waitFor(() => onPage("rehearse") && button("Start rehearsal"));
  await s.sleep(800);
  await s.press(await s.waitFor(() => button("Start rehearsal")));
  s.caption("10 · Each word lights up as you say it. One line is skipped");
  await s.waitFor(() => button("Pause"), 15_000);
  await say("run");
  await s.sleep(900);
  s.caption("11 · Stop halfway, and Ennam scores the run");
  await s.press(await s.waitFor(() => button("Stop and score")));

  // 12–13. The report: what was missed, the talk marked, yours against a model.
  await s.waitFor(() => onPage("report"), 30_000);
  s.caption("12 · The report: what you said, what you missed, part by part");
  await s.sleep(2500);
  const review = await s.waitFor(() => document.querySelector("#review-h"), 15_000);
  await s.moveTo(review);
  await s.sleep(1500);
  const missed = document.querySelector<HTMLElement>(".rv-part:not(.clean) summary, .rv-part summary");
  if (missed) { await s.moveTo(missed); await s.sleep(1500); }
  const yours = button(/Play yours/);
  if (yours) {
    s.caption("13 · Hear yours, then a model, line by line");
    await s.press(yours);
    await s.sleep(1500);
    await s.waitFor(() => button(/Play yours/), 30_000);
    const model = button(/Play a model/);
    if (model) { await s.press(model); await s.sleep(1500); await s.waitFor(() => button(/Play a model/), 30_000); }
  }
  s.caption("That's Ennam. Your turn: tap the mic on Home");
  await s.sleep(3000);
}
