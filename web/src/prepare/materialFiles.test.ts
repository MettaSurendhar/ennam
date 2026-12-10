import { describe, expect, it } from "vitest";
import { budgetNote, kindOf, readLine } from "./materialFiles";

describe("material files", () => {
  it("reads PDF, Markdown and text in the browser, and sends PPTX, DOCX and images to the server", () => {
    expect(kindOf("resume.PDF")).toEqual({ kind: "pdf", read: "browser" });
    expect(kindOf("notes.markdown")).toEqual({ kind: "md", read: "browser" });
    expect(kindOf("deck.pptx")).toEqual({ kind: "pptx", read: "server" });
    expect(kindOf("photo.jpeg")).toEqual({ kind: "image", read: "server" });
    expect(kindOf("logo.svg")).toBeNull();
    expect(kindOf("noextension")).toBeNull();
  });

  it("says what Ennam read, and when the files hold more than the draft reads", () => {
    expect(readLine({ id: "1", name: "a.pdf", kind: "pdf", words: 1 })).toBe("Ennam read 1 word");
    expect(readLine({ id: "2", name: "b.png", kind: "image", words: 12 })).toBe("Ennam read 12 words of text and facts in this image");
    expect(budgetNote([{ id: "1", name: "a", kind: "txt", words: 6000 }])).toBeNull();
    expect(budgetNote([{ id: "1", name: "a", kind: "txt", words: 5000 }, { id: "2", name: "b", kind: "txt", words: 2500 }]))
      .toBe("Your files have 7,500 words. The draft reads the first 6,000, shared across the files by size.");
  });
});
