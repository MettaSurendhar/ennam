import { describe, expect, it } from "vitest";
import type { Flow } from "../llm/schema.js";
import { dismissFlag, editPart } from "./flowEdits.js";

const talk = (): Flow => ({
  title: "QR attendance",
  language: "en",
  target_seconds: 60,
  segments: ["Roll call takes *five minutes* every class.", "We tested it with 60 students in one class.", "Attendance in one minute. // Thank you."].map((text, i) => ({
    id: `s${i + 1}`,
    kind: i === 0 ? "opening" : i === 2 ? "closing" : "point",
    title: `Part ${i + 1}`,
    text,
    slide_hint: null,
    delivery: { pace: "normal", cue: "Steady." },
  })),
  questions: [],
  flags: [
    { segment_id: "s2", note: "Check this number.", quote: "60 students" },
    { segment_id: "s2", note: "Check this claim." },
    { segment_id: "s1", note: "Check this time.", quote: "five minutes" },
  ],
});

describe("editPart", () => {
  it("puts the speaker's words in, tagged as theirs, and leaves the other parts alone", () => {
    const result = editPart(talk(), "s2", "We tried it with *60 students* in my class.");
    if (!result.ok) throw new Error(result.message);
    expect(result.flow.segments[1]).toMatchObject({ text: "We tried it with *60 students* in my class.", edited_by_user: true });
    expect(result.flow.segments[0]).toEqual(talk().segments[0]);
  });

  it("keeps a flag on the part only while its quoted words are still there", () => {
    const kept = editPart(talk(), "s2", "We tried it with 60 students.");
    const gone = editPart(talk(), "s2", "We tried it with a whole class.");
    if (!kept.ok || !gone.ok) throw new Error("expected ok");
    expect(kept.flow.flags.map((f) => f.note)).toEqual(["Check this number.", "Check this time."]);
    expect(gone.flow.flags.map((f) => f.note)).toEqual(["Check this time."]);
  });

  it("refuses broken marks, too many words, and a missing part", () => {
    expect(editPart(talk(), "s1", "Roll call *takes")).toMatchObject({ ok: false });
    expect(editPart(talk(), "s1", Array.from({ length: 151 }, () => "word").join(" "))).toMatchObject({ ok: false, message: "A part can have 1 to 150 words; this has 151." });
    expect(editPart(talk(), "s9", "Hello there.")).toMatchObject({ ok: false });
  });
});

describe("dismissFlag", () => {
  it("removes only the flag the speaker checked", () => {
    const result = dismissFlag(talk(), "s2", "Check this claim.");
    if (!result.ok) throw new Error(result.message);
    expect(result.flow.flags.map((f) => f.note)).toEqual(["Check this number.", "Check this time."]);
    expect(dismissFlag(talk(), "s3", "Check this claim.")).toMatchObject({ ok: false });
  });
});
