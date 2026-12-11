// "Watch the demo" (DESIGN.md §5): plays the journey on the real screens, as a person would, with a cursor
// that moves to each control and presses it. Every step waits for the app, so a slow screen only slows it.
import { create } from "zustand";
import { pauseVoice, resumeVoice, stopSaying } from "./voice";

type DemoState = {
  on: boolean;
  paused: boolean;
  caption: string | null;
  /** The cursor, in viewport pixels; `down` while it presses. */
  cursor: { x: number; y: number; down: boolean; shown: boolean };
};

export const useDemo = create<DemoState>(() => ({
  on: false, paused: false, caption: null, cursor: { x: window.innerWidth / 2, y: window.innerHeight / 2, down: false, shown: false },
}));

export class DemoStopped extends Error {}

let token = 0;
/** Ends the demo where it is; the talk stays open. */
export function stopDemo(): void {
  token += 1;
  stopSaying();
  void resumeVoice();
  useDemo.setState({ on: false, paused: false, caption: null });
}

export function setPaused(paused: boolean): void {
  useDemo.setState({ paused });
  void (paused ? pauseVoice() : resumeVoice());
}

/** The helpers a step uses. Each throws DemoStopped once the demo has been stopped. */
export function stage(): Stage {
  const mine = ++token;
  const alive = (): void => { if (mine !== token) throw new DemoStopped(); };
  const sleep = async (ms: number): Promise<void> => {
    let left = ms;
    while (left > 0) {
      alive();
      const step = Math.min(100, left);
      await new Promise((resolve) => setTimeout(resolve, step));
      if (!useDemo.getState().paused) left -= step;
    }
    alive();
  };
  const waitFor = async <T>(find: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> => {
    for (let waited = 0; waited < timeoutMs; waited += 100) {
      const found = find();
      if (found) return found;
      await sleep(100);
    }
    throw new DemoStopped(`The demo waited too long for the next step.`);
  };
  const moveTo = async (el: Element): Promise<void> => {
    const box0 = el.getBoundingClientRect();
    if (box0.top < 70 || box0.bottom > window.innerHeight - 110) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      await sleep(650);
    }
    const box = el.getBoundingClientRect();
    useDemo.setState((s) => ({ cursor: { ...s.cursor, x: box.left + box.width / 2, y: box.top + box.height / 2, shown: true } }));
    await sleep(800);
  };
  const press = async (el: HTMLElement): Promise<void> => {
    await moveTo(el);
    useDemo.setState((s) => ({ cursor: { ...s.cursor, down: true } }));
    await sleep(180);
    el.click();
    useDemo.setState((s) => ({ cursor: { ...s.cursor, down: false } }));
    await sleep(450);
  };
  const type = async (el: HTMLInputElement | HTMLTextAreaElement, text: string, msPerChar = 45): Promise<void> => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setValue = Object.getOwnPropertyDescriptor(proto, "value")!.set!;
    el.focus();
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    const before = el.value.slice(0, start);
    const after = el.value.slice(end);
    for (let i = 0; i <= text.length; i += 1) {
      setValue.call(el, before + text.slice(0, i) + after);
      el.setSelectionRange(before.length + i, before.length + i);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      await sleep(msPerChar);
    }
  };
  const caption = (text: string | null): void => { alive(); useDemo.setState({ caption: text }); };
  return { alive, sleep, waitFor, moveTo, press, type, caption };
}

export type Stage = {
  alive: () => void;
  sleep: (ms: number) => Promise<void>;
  waitFor: <T>(find: () => T | null | undefined | false, timeoutMs?: number) => Promise<T>;
  moveTo: (el: Element) => Promise<void>;
  press: (el: HTMLElement) => Promise<void>;
  type: (el: HTMLInputElement | HTMLTextAreaElement, text: string, msPerChar?: number) => Promise<void>;
  caption: (text: string | null) => void;
};

const visible = (el: Element): boolean => {
  const box = el.getBoundingClientRect();
  return box.width > 0 && box.height > 0 && !(el as HTMLElement).closest("[hidden], .demo-ui");
};
const nameOf = (el: Element): string => (el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim();

/** An enabled, visible button whose name matches, optionally inside `within`. */
export function button(name: string | RegExp, within: ParentNode = document): HTMLButtonElement | null {
  const match = (n: string) => (typeof name === "string" ? n === name : name.test(n));
  return Array.from(within.querySelectorAll("button")).find((b) => !b.disabled && visible(b) && match(nameOf(b))) ?? null;
}

export function field(label: string | RegExp): HTMLInputElement | HTMLTextAreaElement | null {
  const match = (n: string) => (typeof label === "string" ? n === label : label.test(n));
  return Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"))
    .find((el) => visible(el) && match(el.getAttribute("aria-label") ?? "")) ?? null;
}

/** Part n (1-based) on the Draft or the Flow. */
export function part(n: number): HTMLElement | null {
  return document.querySelectorAll<HTMLElement>("article.part")[n - 1] ?? null;
}
