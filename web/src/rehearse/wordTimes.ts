// When each script word was said, from the audio times of the words heard (REHEARSAL.md §4.2).
// Each settled word is matched in turn. The script words it makes "ok" take the time of the heard
// word with the same spelling, among the words heard since the last one placed (the matcher
// sometimes confirms a word only once the next one is heard); else the time of the newest word.
import type { TimedWord } from "./deepgramResults";
import { matchHeard, type MatchOptions } from "./matcher";
import { heardTokens } from "./normalize";
import type { ScriptWord } from "./types";

export type WordTimes = { saidAt: (number | undefined)[]; endAt: (number | undefined)[] };

export class WordClock {
  private readonly times: WordTimes = { saidAt: [], endAt: [] };
  private seen = 0;
  private placed = -1; // the last heard word a script word was timed from
  private text = "";
  private tokens: string[] = []; // each heard word, normalised as the matcher sees it

  constructor(private readonly words: ScriptWord[], private readonly options: MatchOptions = {}) {}

  /** finals: every settled word heard so far, in order. Only the new ones are matched. */
  update(finals: TimedWord[]): WordTimes {
    for (; this.seen < finals.length; this.seen++) {
      const heard = finals[this.seen]!;
      this.text = this.text ? `${this.text} ${heard.word}` : heard.word;
      this.tokens.push(heardTokens(heard.word).join(""));
      const m = matchHeard(this.words, heardTokens(this.text), this.options);
      m.states.forEach((s, i) => {
        if (s !== "ok" || this.times.saidAt[i] !== undefined) return;
        // Never past the newest word: one heard word can confirm several script words.
        let k = Math.min(this.placed + 1, this.seen);
        while (k < this.seen && this.tokens[k] !== this.words[i]!.n) k++;
        const from = finals[k]!;
        this.placed = k;
        this.times.saidAt[i] = from.startMs;
        this.times.endAt[i] = from.endMs;
      });
    }
    return this.times;
  }
}
