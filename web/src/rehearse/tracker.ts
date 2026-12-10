// One run's matching and auto-finish (REHEARSAL.md §7). Pure apart from one timer.
import { matchHeard, type MatchOptions } from "./matcher";
import { heardTokens } from "./normalize";
import type { MatchResult, ScriptWord, WordState } from "./types";

export const FINISH_DELAY_MS = 900;

export class RunTracker {
  private finishTimer: ReturnType<typeof setTimeout> | null = null;
  private lastFinal = "";
  private text = "";
  private finalStates: WordState[] = [];

  constructor(private readonly words: ScriptWord[], private readonly onFinish: () => void, private readonly options: MatchOptions = {}) {}

  /**
   * Recompute from scratch on every recognition event. Only FINAL text may end the run, and only
   * final text may turn a word red: the browser revises its interim guesses (REHEARSAL.md §6.1).
   */
  update(text: string, finalText: string): MatchResult {
    this.text = text;
    if (finalText !== this.lastFinal) {
      this.lastFinal = finalText;
      const settled = matchHeard(this.words, heardTokens(finalText), this.options);
      this.finalStates = settled.states;
      const reachedEnd = settled.pos >= this.words.length;
      if (reachedEnd && this.finishTimer === null) this.finishTimer = setTimeout(this.onFinish, FINISH_DELAY_MS);
      if (!reachedEnd) this.cancel();
    }
    const live = matchHeard(this.words, heardTokens(text), this.options);
    const states = live.states.map((s, i) => (s === "bad" || s === "skip") && this.finalStates[i] !== s ? "up" : s);
    return { ...live, states };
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
