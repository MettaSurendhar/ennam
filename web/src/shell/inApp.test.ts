import { describe, expect, it } from "vitest";
import { browserNote, inAppBrowser } from "./inApp";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko)";

describe("inAppBrowser", () => {
  it("names the apps whose browser says who they are", () => {
    expect(inAppBrowser(`${IPHONE} Mobile/15E148 [LinkedInApp]`)).toBe("LinkedIn");
    expect(inAppBrowser(`${ANDROID} Chrome/131.0 Mobile Safari/537.36 Instagram 360.0`)).toBe("Instagram");
    expect(inAppBrowser(`${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/490.0]`)).toBe("Facebook");
  });

  it("spots another app's browser by its WebView marks", () => {
    expect(inAppBrowser(`Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36`)).toBe("an app");
    expect(inAppBrowser(`${IPHONE} Mobile/15E148`)).toBe("an app");
  });

  it("leaves real browsers alone, and a page saved to an iPhone's Home Screen", () => {
    expect(inAppBrowser(`${ANDROID} Chrome/131.0 Mobile Safari/537.36`)).toBeNull();
    expect(inAppBrowser(`${IPHONE} Version/18.1 Mobile/15E148 Safari/604.1`)).toBeNull();
    expect(inAppBrowser(`${IPHONE} CriOS/131.0 Mobile/15E148 Safari/604.1`)).toBeNull();
    expect(inAppBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0")).toBeNull();
    expect(inAppBrowser(`${IPHONE} Mobile/15E148`, true)).toBeNull();
  });

  it("says whose browser it is when it knows", () => {
    expect(browserNote("LinkedIn")).toBe("LinkedIn's browser often can't use the microphone.");
    expect(browserNote("an app")).toBe("This app's browser often can't use the microphone.");
  });
});
