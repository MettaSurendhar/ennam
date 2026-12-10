import { describe, expect, it } from "vitest";
import { deviceLink, isTalkKey } from "./deviceLink";

describe("the device link", () => {
  it("points at the app's link page, whatever page it was made on", () => {
    expect(deviceLink("https://ennam.app/", "3f2a9c1e-77aa-4b1c-9d00-123456789abc")).toBe("https://ennam.app/#/link/3f2a9c1e-77aa-4b1c-9d00-123456789abc");
    expect(deviceLink("http://localhost:5317/#/talk/x/draft", "abcd1234")).toBe("http://localhost:5317/#/link/abcd1234");
  });

  it("accepts only a key's shape", () => {
    expect(isTalkKey("3f2a9c1e-77aa-4b1c-9d00-123456789abc")).toBe(true);
    expect(isTalkKey("short")).toBe(false);
    expect(isTalkKey("has spaces in it")).toBe(false);
    expect(isTalkKey("<script>alert(1)</script>")).toBe(false);
    expect(isTalkKey(undefined)).toBe(false);
  });
});
