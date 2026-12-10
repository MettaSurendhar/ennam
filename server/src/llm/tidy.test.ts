import { describe, expect, it } from "vitest";
import { stripMarkup } from "../lib/markup.js";
import { tidyMarks } from "./tidy.js";

describe("tidyMarks (docs/AI.md §7.1)", () => {
  it("leaves marks within the limits exactly as they are", () => {
    const text = "We tested it for *one week*. // *300 books* came back, / and ~nobody queued~.";
    expect(tidyMarks(text)).toBe(text);
  });

  it("keeps the first 2 stress marks of a sentence and unwraps the rest", () => {
    expect(tidyMarks("The *board* saw *18 percent* growth at *Pune plant* this year.")).toBe("The *board* saw *18 percent* growth at Pune plant this year.");
  });

  it("keeps at most 4 stress marks in a part", () => {
    expect(tidyMarks("*A* and *B*. *C* and *D*. *E* here.")).toBe("*A* and *B*. *C* and *D*. E here.");
  });

  it("keeps the first slow mark and the first full pause; later full pauses become short pauses", () => {
    expect(tidyMarks("~One~ thing. // Then ~two~ things. // Done.")).toBe("~One~ thing. // Then two things. / Done.");
  });

  it("never changes the words", () => {
    const text = "*a* *b* *c* ~d~ ~e~ // f // g. *h* *i* *j* *k*.";
    expect(stripMarkup(tidyMarks(text))).toBe(stripMarkup(text));
  });
});
