import { describe, expect, it } from "vitest";
import { insertedWords, wordsOf } from "./wordDiff";

describe("insertedWords", () => {
  it("marks only the words Ennam added", () => {
    const after = "Did you know roll call takes five minutes every class?";
    const inserted = insertedWords("Roll call takes five minutes every class.", after);
    expect([...inserted].map((i) => wordsOf(after)[i])).toEqual(["Did", "you", "know"]);
  });

  it("ignores marks and punctuation, and marks a replaced word", () => {
    expect(insertedWords("We tested it with *60 students*.", "We tested it with 60 students!").size).toBe(0);
    const after = "We tested it with 80 students.";
    expect([...insertedWords("We tested it with 60 students.", after)].map((i) => wordsOf(after)[i])).toEqual(["80"]);
  });

  it("marks every word of a new part", () => {
    expect(insertedWords("", "A whole new part.").size).toBe(4);
  });
});
