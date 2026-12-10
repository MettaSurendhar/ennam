import { STEPS, type Step } from "../talk/model";

// The furthest step reached in each talk, per browser, so Home can show "At Draft" (the mock's card footer).
const KEY = (talkId: string): string => `ennam-step:${talkId}`;
const order = (step: string | null): number => STEPS.findIndex((s) => s.id === step);

export function rememberStep(talkId: string, step: Step): void {
  if (step === "slides") return;
  if (order(step) > order(localStorage.getItem(KEY(talkId)))) localStorage.setItem(KEY(talkId), step);
}

export function reachedStep(talkId: string): number {
  return Math.max(0, order(localStorage.getItem(KEY(talkId))));
}

// The step the speaker was last on, per tab, so Files can show it on the thread and go back to it.
const LAST = (talkId: string): string => `ennam-last-step:${talkId}`;

export function visitStep(talkId: string, step: Step): void {
  if (step !== "slides") sessionStorage.setItem(LAST(talkId), step);
}

/** Where Files goes back to: the last step visited, else the Draft (or Prepare before there is one). */
export function backStep(talkId: string, hasDraft: boolean): Exclude<Step, "slides"> {
  const last = STEPS.find((s) => s.id === sessionStorage.getItem(LAST(talkId)));
  return last ? last.id : hasDraft ? "draft" : "prepare";
}
