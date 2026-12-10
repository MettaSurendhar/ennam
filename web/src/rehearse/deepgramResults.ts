// Reading Deepgram's live results (REHEARSAL.md §4.2). Pure: no DOM, no network.
// Deepgram sends guesses for the newest stretch of audio, then a final result for it; each word
// comes with its start and end in the audio, which is what the delivery checks need.
import type { Script } from "./types";

/** A word Deepgram has settled, with its place in the audio in ms (pauses send no audio). */
export type TimedWord = { word: string; startMs: number; endMs: number };

export type ListenSettings = { listenUrl: string; model: string; language: string };

// Deepgram takes up to 100 key terms and 500 tokens in all; words are kept well under that.
const MAX_TERMS = 100;
const MAX_TERM_WORDS = 250;
const MIN_WORD_LENGTH = 4;

/**
 * What Deepgram should expect to hear: the must-say terms first, then the talk's own words
 * (content words of 4 letters or more, once each), so names like "MongoDB" are heard as written.
 */
export function vocabulary(script: Script, keyTerms: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  let words = 0;
  const add = (term: string): void => {
    const t = term.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    const key = t.toLowerCase();
    const n = t.split(/\s+/).length;
    if (!t || seen.has(key) || out.length >= MAX_TERMS || words + n > MAX_TERM_WORDS) return;
    seen.add(key);
    out.push(t);
    words += n;
  };
  keyTerms.forEach(add);
  for (const w of script.words) if (!w.small && w.n.length >= MIN_WORD_LENGTH) add(w.raw);
  return out;
}

/** The streaming address: 16 kHz mono PCM, live guesses, and the talk's vocabulary to listen for. */
export function listenAddress(settings: ListenSettings, terms: string[]): string {
  const query = new URLSearchParams({
    model: settings.model,
    language: settings.language,
    encoding: "linear16",
    sample_rate: "16000",
    channels: "1",
    interim_results: "true",
    endpointing: "300",
  });
  for (const term of terms.slice(0, MAX_TERMS)) query.append("keyterm", term);
  return `${settings.listenUrl}?${query.toString()}`;
}

type RawWord = { word?: unknown; start?: unknown; end?: unknown };

function wordsOf(message: unknown): TimedWord[] | null {
  if (typeof message !== "object" || message === null) return null;
  const m = message as { type?: unknown; channel?: { alternatives?: { words?: unknown }[] } };
  if (m.type !== "Results") return null;
  const words = m.channel?.alternatives?.[0]?.words;
  if (!Array.isArray(words)) return null;
  return (words as RawWord[]).flatMap((w) =>
    typeof w.word === "string" && typeof w.start === "number" && typeof w.end === "number" && w.word.trim()
      ? [{ word: w.word.trim(), startMs: Math.round(w.start * 1000), endMs: Math.round(w.end * 1000) }]
      : [],
  );
}

/** Everything heard so far: settled words, plus the latest guess for the stretch after them. */
export class LiveTranscript {
  readonly finals: TimedWord[] = [];
  private guess: TimedWord[] = [];

  /** Takes one message; true when the heard text changed. */
  apply(message: unknown): boolean {
    const words = wordsOf(message);
    if (words === null) return false;
    if ((message as { is_final?: unknown }).is_final === true) {
      // Deepgram also settles stretches of silence: an empty final changes nothing.
      const changed = words.length > 0 || this.guess.length > 0;
      this.finals.push(...words);
      this.guess = [];
      return changed;
    }
    const changed = words.map((w) => w.word).join(" ") !== this.guess.map((w) => w.word).join(" ");
    this.guess = words;
    return changed;
  }

  /** The end of the last word in a results message (ms), or null: for measuring the lag. */
  lastEndMs(message: unknown): number | null {
    const words = wordsOf(message);
    return words?.length ? words[words.length - 1]!.endMs : null;
  }

  text(): string {
    return [...this.finals, ...this.guess].map((w) => w.word).join(" ");
  }

  finalText(): string {
    return this.finals.map((w) => w.word).join(" ");
  }
}
