import { api, CLIENT_KEY } from "../api/client";
import { ALWAYS_ON, API_BASE } from "../api/base";
import { keeper } from "../keep/keep";
import { isTalkKey } from "../lib/deviceLink";

// Ennam has one address to share: the always-on front page. Opened at the server's own address, it passes people on,
// with the key to their talks if they have any (FRONT_PAGE on the server, docs/ARCHITECTURE.md §10).

const PATIENCE_MS = 4000;
const MOVED = /^#\/moved\/([^/?]+)(\/.*)?$/;

const within = <T>(answer: Promise<T>, otherwise: T): Promise<T> =>
  Promise.race([answer.catch(() => otherwise), new Promise<T>((resolve) => { setTimeout(() => resolve(otherwise), PATIENCE_MS); })]);

/** Where to go on the front page: the same place, with the key when there are talks to bring. */
export function onward(front: string, hash: string, key: string | null): string {
  const path = hash.replace(/^#/, "") || "/";
  // A link from another device carries its own key.
  return key && !path.startsWith("/link/") ? `${front}/#/moved/${key}${path}` : `${front}/#${path}`;
}

/** On the server's own address: true when this browser is on its way to the front page. */
export async function passOn(): Promise<boolean> {
  const front = await within(api.getHealth().then((health) => health.front_page ?? null), null);
  if (!front || front === location.origin) return false;
  const key = localStorage.getItem(CLIENT_KEY);
  // Not sure (no answer)? Bring the key: the front page asks before it replaces anything.
  const hasTalks = key !== null && await within(keeper.list(api.listSessions).then(({ talks }) => talks.some((t) => t.is_demo === 0)), true);
  // Pages here send no referrer; the front page needs this one to know the key came from here.
  const referrer = document.createElement("meta");
  referrer.name = "referrer";
  referrer.content = "origin";
  document.head.append(referrer);
  location.replace(onward(front, location.hash, hasTalks ? key : null));
  return true;
}

/** This page was opened from the server's own address. A link made by someone else can't pretend this. */
export function fromOldAddress(): boolean {
  try { return ALWAYS_ON && new URL(document.referrer).origin === new URL(API_BASE).origin; } catch { return false; }
}

/**
 * What to do with a key brought along. It's used without asking only when it came from Ennam's old address and this
 * browser has no key yet; otherwise a made-up link could make someone save their talks under another person's key.
 */
export function arrival(hash: string, own: string | null, trusted: boolean): { hash: string; use: string | null } | null {
  const moved = MOVED.exec(hash);
  if (!moved) return null;
  const [, key, path = "/"] = moved;
  if (!isTalkKey(key)) return { hash: "#/", use: null };
  if (own === key) return { hash: `#${path}`, use: null };
  return trusted && own === null ? { hash: `#${path}`, use: key } : { hash: `#/link/${key}`, use: null };
}

/** On the front page, before anything else: takes in the talks brought from the old address. */
export function arrive(): void {
  const next = arrival(location.hash, localStorage.getItem(CLIENT_KEY), fromOldAddress());
  if (!next) return;
  if (next.use) localStorage.setItem(CLIENT_KEY, next.use);
  history.replaceState(null, "", next.hash);
}
