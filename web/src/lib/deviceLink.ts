import { clientId, CLIENT_KEY } from "../api/client";

// "Use on another device" (the developer's choice, 11 Dec): Ennam has no accounts, so a talk belongs to the
// browser's key (X-Client-Id). The link carries that key; opening it on another device, and saying yes,
// makes that device use the same key, so it shows the same talks. Anyone with the link can see them.

const KEY_SHAPE = /^[A-Za-z0-9-]{8,64}$/;

export const isTalkKey = (value: string | undefined): value is string => value !== undefined && KEY_SHAPE.test(value);

/** The link to open on another device. `base` is where the app is served, e.g. location.origin + pathname. */
export const deviceLink = (base: string, key: string): string => `${base.replace(/#.*$/, "").replace(/\/?$/, "/")}#/link/${key}`;

const PREVIOUS_KEY = "ennam-previous-client-id";

/** Makes this browser use `key` from now on, keeping its own key so it can go back. */
export function switchTalkKey(key: string): void {
  if (!isTalkKey(key)) throw new Error("That link isn't an Ennam device link.");
  const own = clientId();
  if (own !== key) localStorage.setItem(PREVIOUS_KEY, own);
  localStorage.setItem(CLIENT_KEY, key);
}

/** The key this browser used before it opened another device's link, if any. */
export const previousTalkKey = (): string | null => {
  const key = localStorage.getItem(PREVIOUS_KEY);
  return isTalkKey(key ?? undefined) && key !== clientId() ? key : null;
};
