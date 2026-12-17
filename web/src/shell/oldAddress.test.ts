import { describe, expect, it, vi } from "vitest";

vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
const { arrival, onward } = await import("./oldAddress");

const KEY = "11111111-aaaa-4bbb-8ccc-222222222222";
const OTHER = "33333333-aaaa-4bbb-8ccc-444444444444";
const FRONT = "https://front.example";

describe("passing people on from the old address", () => {
  it("keeps the place, and brings the key only when there are talks", () => {
    expect(onward(FRONT, "", null)).toBe(`${FRONT}/#/`);
    expect(onward(FRONT, "#/usage", null)).toBe(`${FRONT}/#/usage`);
    expect(onward(FRONT, "#/talk/a/draft", KEY)).toBe(`${FRONT}/#/moved/${KEY}/talk/a/draft`);
  });

  it("leaves a link from another device as it is", () => {
    expect(onward(FRONT, `#/link/${OTHER}`, KEY)).toBe(`${FRONT}/#/link/${OTHER}`);
  });
});

describe("arriving with a key", () => {
  it("uses it at once in a browser with nothing of its own", () => {
    expect(arrival(`#/moved/${KEY}/talk/a/draft`, null, true)).toEqual({ hash: "#/talk/a/draft", use: KEY });
    expect(arrival(`#/moved/${KEY}/`, null, true)).toEqual({ hash: "#/", use: KEY });
  });

  it("asks when this browser has its own key, or the link didn't come from the old address", () => {
    expect(arrival(`#/moved/${KEY}/`, OTHER, true)).toEqual({ hash: `#/link/${KEY}`, use: null });
    expect(arrival(`#/moved/${KEY}/`, null, false)).toEqual({ hash: `#/link/${KEY}`, use: null });
  });

  it("goes straight on when it already has that key, and ignores what isn't a key", () => {
    expect(arrival(`#/moved/${KEY}/usage`, KEY, false)).toEqual({ hash: "#/usage", use: null });
    expect(arrival("#/moved/no%20key/", null, true)).toEqual({ hash: "#/", use: null });
    expect(arrival("#/talk/a/draft", null, true)).toBeNull();
  });
});
