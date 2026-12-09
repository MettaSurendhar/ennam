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
