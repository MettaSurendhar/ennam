import { describe, expect, it } from "vitest";
import { briefSha, changedSince, readingSha } from "./understanding.js";

const files = [{ name: "notes.txt", text: "60 students" }];

describe("changedSince", () => {
  it("is null while the brief and the files are the ones Ennam read", () => {
    expect(changedSince(readingSha("A brief", files), " A brief ", files)).toBeNull();
  });
  it("says the brief changed before it looks at the files", () => {
    expect(changedSince(readingSha("A brief", files), "Another brief", [])).toBe("brief");
  });
  it("says the files changed when one is added, removed or edited", () => {
    const stored = readingSha("A brief", files);
    expect(changedSince(stored, "A brief", [])).toBe("files");
    expect(changedSince(stored, "A brief", [...files, { name: "more.txt", text: "x" }])).toBe("files");
    expect(changedSince(stored, "A brief", [{ name: "notes.txt", text: "70 students" }])).toBe("files");
  });
  it("treats a reading saved before files were hashed as about its brief only", () => {
    expect(changedSince(briefSha("A brief"), "A brief", files)).toBeNull();
    expect(changedSince(briefSha("A brief"), "Another", files)).toBe("brief");
  });
});
