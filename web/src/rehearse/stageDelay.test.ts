import { afterEach, describe, expect, it } from "vitest";
import { checkOnDevice } from "./onDevice";
import { stageLag } from "./review";

describe("the stage's delay", () => {
  it("is the median gap between saying a word and the stage hearing it, on one clock", () => {
    // Words said every 300 ms in the recording, which started 200 ms into the run; heard 800 ms later (one late outlier).
    const passAt = [0, 300, 600, 900, 1200, 1500];
    const liveAt = passAt.map((t, i) => t + 200 + (i === 3 ? 3000 : 800));
    expect(stageLag(liveAt, passAt, 200)).toBe(800);
  });

  it("needs a few words heard by both", () => {
    expect(stageLag([100, 200], [0, 100], 0)).toBeNull();
  });
});

describe("on-device listening (the ?local=1 trial)", () => {
  const g = globalThis as unknown as { window?: unknown };
  afterEach(() => { delete g.window; });
  const withBrowser = (available?: (o: { langs: string[] }) => Promise<string>) => {
    const Ctor = Object.assign(function SpeechRecognition() {}, available ? { available } : {});
    g.window = { SpeechRecognition: Ctor };
  };

  it("uses Indian English when the device has it, else US English", async () => {
    withBrowser(async ({ langs }) => (langs[0] === "en-IN" ? "available" : "unavailable"));
    expect(await checkOnDevice()).toEqual({ lang: "en-IN", status: "available" });
    withBrowser(async ({ langs }) => (langs[0] === "en-US" ? "available" : "unavailable"));
    expect((await checkOnDevice()).lang).toBe("en-US");
  });

  it("says when a language pack can be downloaded, or the browser can't", async () => {
    withBrowser(async ({ langs }) => (langs[0] === "en-US" ? "downloadable" : "unavailable"));
    expect(await checkOnDevice()).toEqual({ lang: null, status: "downloadable" });
    withBrowser();
    expect(await checkOnDevice()).toEqual({ lang: null, status: "missing" });
  });
});
