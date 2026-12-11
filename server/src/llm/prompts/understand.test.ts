import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { UNDERSTAND_SYSTEM_PROMPT } from "./understand.js";

// The prompt must be docs/AI.md §6.3 exactly (CLAUDE.md). Line endings normalised: a Windows checkout has CRLF.
const doc = fs.readFileSync(new URL("../../../../docs/AI.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const section = doc.slice(doc.indexOf("### 6.3 Understand: system prompt"));
const docPrompt = section.slice(section.indexOf("```text\n") + 8, section.indexOf("\n```", section.indexOf("```text\n")));

describe("the Understand prompt", () => {
  it("is the text of docs/AI.md §6.3, word for word", () => {
    expect(UNDERSTAND_SYSTEM_PROMPT.split("\n")).toEqual(docPrompt.split("\n"));
  });
});
