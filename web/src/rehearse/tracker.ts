// One run's matching and auto-finish (REHEARSAL.md §7). Pure apart from one timer.
import { matchHeard, type MatchOptions } from "./matcher";
import { heardTokens } from "./normalize";
import type { MatchResult, ScriptWord } from "./types";

export const FINISH_DELAY_MS = 900;

export class RunTracker {
  private finishTimer: ReturnType<typeof setTimeout> | null = null;
  private lastFinal = "";
  private text = "";

  constructor(private readonly words: ScriptWord[], private readonly onFinish: () => void, private readonly options: MatchOptions = {}) {}

  /** Recompute from scratch on every recognition event. Only FINAL text may end the run. */
  update(text: string, finalText: string): MatchResult {
    this.text = text;
    if (finalText !== this.lastFinal) {
      this.lastFinal = finalText;
      const reachedEnd = matchHeard(this.words, heardTokens(finalText), this.options).pos >= this.words.length;
      if (reachedEnd && this.finishTimer === null) this.finishTimer = setTimeout(this.onFinish, FINISH_DELAY_MS);
      if (!reachedEnd) this.cancel();
    }
    return matchHeard(this.words, heardTokens(text), this.options);
  }

  /** Everything heard so far: the finals plus any last interim (used for scoring). */
  final(): MatchResult {
    return matchHeard(this.words, heardTokens(this.text), this.options);
  }

  cancel(): void {
    if (this.finishTimer !== null) clearTimeout(this.finishTimer);
    this.finishTimer = null;
  }
}
