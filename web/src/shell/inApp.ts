// A link tapped in LinkedIn, Instagram or Facebook opens in that app's own browser, which often can't use
// the microphone. Most open-beta visits came that way on a phone, and none reached a rehearsal, so Ennam
// says so and offers the way out: the app's "Open in browser", or the link to paste into Chrome or Safari.

const APPS: Array<[RegExp, string]> = [
  [/LinkedInApp/i, "LinkedIn"],
  [/Instagram/i, "Instagram"],
  [/FBAN|FBAV|FB_IAB|FBIOS/, "Facebook"],
  [/Snapchat/i, "Snapchat"],
];

/** The app whose built-in browser this is ("an app" when it can't tell which), or null in a real browser. */
export function inAppBrowser(ua: string, homeScreenApp = false): string | null {
  const named = APPS.find(([pattern]) => pattern.test(ua));
  if (named) return named[1];
  // Android's WebView says "; wv)". On an iPhone every real browser, Chrome and Firefox included, still says
  // "Safari/"; a page saved to the Home Screen doesn't, and it can use the microphone.
  if (/Android/.test(ua) && /; wv\)/.test(ua)) return "an app";
  if (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua) && !homeScreenApp) return "an app";
  return null;
}

export const browserNote = (app: string): string =>
  `${app === "an app" ? "This app's browser" : `${app}'s browser`} often can't use the microphone.`;

export const thisBrowsersApp = (): string | null =>
  inAppBrowser(navigator.userAgent, (navigator as Navigator & { standalone?: boolean }).standalone === true);
