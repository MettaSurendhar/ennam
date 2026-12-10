// When each script word was said, from the audio times of the words heard (REHEARSAL.md §4.2).
// Each settled word is matched in turn: the script words it makes "ok" were said at its time.
import type { TimedWord } from "./deepgramResults";
import { matchHeard, type MatchOptions } from "./matcher";
import { heardTokens } from "./normalize";
import type { ScriptWord } from "./types";

export type WordTimes = { saidAt: (number | undefined)[]; endAt: (number | undefined)[] };

export class WordClock {
  private readonly times: WordTimes = { saidAt: [], endAt: [] };
  private seen = 0;
  private text = "";

  constructor(private readonly words: ScriptWord[], private readonly options: MatchOptions = {}) {}

  /** finals: every settled word heard so far, in order. Only the new ones are matched. */
  update(finals: TimedWord[]): WordTimes {
    for (; this.seen < finals.length; this.seen++) {
      const heard = finals[this.seen]!;
      this.text = this.text ? `${this.text} ${heard.word}` : heard.word;
      const m = matchHeard(this.words, heardTokens(this.text), this.options);
      m.states.forEach((s, i) => {
        if (s !== "ok" || this.times.saidAt[i] !== undefined) return;
        this.times.saidAt[i] = heard.startMs;
        this.times.endAt[i] = heard.endMs;
      });
    }
    return this.times;
  }
}
