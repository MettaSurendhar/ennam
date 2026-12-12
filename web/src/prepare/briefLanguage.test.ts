import { describe, expect, it } from "vitest";
import { browserLang, groqLang, recorderNote } from "./briefLanguage";

describe("the brief's language", () => {
  it("lets Groq find the language by default, and keeps a chosen one", () => {
    expect(groqLang("auto")).toBe("auto");
    expect(groqLang("ta-IN")).toBe("ta-Latn");
    expect(groqLang("en-IN")).toBe("en");
  });

  it("has the browser listen for Tamil when it can't find the language itself", () => {
    expect(browserLang("auto")).toBe("ta-IN");
    expect(browserLang("en-IN")).toBe("en-IN");
  });

  it("tells a browser-only speaker how to switch to English", () => {
    expect(recorderNote(false, "auto")).toMatch(/choose English/);
    expect(recorderNote(false, "en-IN")).not.toMatch(/choose English/);
    expect(recorderNote(true, "auto")).toMatch(/Groq/);
  });
});

describe("the note under the recorder with Groq", () => {
  it("by default says Tamil is written in English letters, and points Hindi speakers to their choice", () => {
    expect(recorderNote(true, "auto")).toMatch(/English letters/);
    expect(recorderNote(true, "auto")).toMatch(/Choose Hindi or Hinglish/);
    expect(recorderNote(true, "hi-IN")).not.toMatch(/Choose Hindi/);
  });
});
