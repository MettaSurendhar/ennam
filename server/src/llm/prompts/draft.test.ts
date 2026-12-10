import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { draftSystemPrompt, type DraftPromptValues } from "./draft.js";

// The prompt must be docs/AI.md §6.1 exactly (CLAUDE.md). Render the code's prompt with the doc's
// placeholders and compare it with the doc's text block.
// Line endings normalised: a Windows checkout has CRLF.
const doc = fs.readFileSync(new URL("../../../../docs/AI.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const section = doc.slice(doc.indexOf("### 6.1 Draft: system prompt"));
const docPrompt = section.slice(section.indexOf("```text\n") + 8, section.indexOf("\n```", section.indexOf("```text\n")));

const placeholder = (name: string) => `{${name}}` as unknown as number;
const values: DraftPromptValues = {
  talkTypeLabel: "{talk type label}",
  level: "{level}",
  jargon: "{jargon}",
  targetSeconds: placeholder("target_seconds"),
  targetWords: placeholder("targetWords"),
  minWords: placeholder("minWords"),
  maxWords: placeholder("maxWords"),
  hookStyleLabel: "{hook style label}",
  jargonRule: "{jargon rule}",
  levelRule: "{level rule}",
  hookRule: "{hook rule}",
  parts: placeholder("parts"),
  structure: "{structure, e.g. hook → problem → solution → how → proof → close}",
  hasMustSay: true,
  maxPartWords: placeholder("maxPartWords"),
  maxSentences: placeholder("maxSentences"),
  partWords: placeholder("partWords"),
  partSentences: placeholder("partSentences"),
  formRule: "{form rule}",
  closeRule: "{close rule}",
  lengthRule: "{length rule}",
  lengthCheck: "{length check}",
};

describe("the Draft prompt", () => {
  it("is the text of docs/AI.md §6.1, word for word", () => {
    const mustSayLine = /^\{either: "(.+)" or: "(.+)"\}$/m;
    const [, given, none] = docPrompt.match(mustSayLine) ?? [];
    expect(given && none).toBeTruthy();
    // Compared line by line, so a failure names the line that drifted.
    expect(draftSystemPrompt(values).split("\n")).toEqual(docPrompt.replace(mustSayLine, given!).split("\n"));
    expect(draftSystemPrompt({ ...values, hasMustSay: false }).split("\n")).toEqual(docPrompt.replace(mustSayLine, none!).split("\n"));
  });
});
