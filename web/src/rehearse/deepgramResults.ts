// Reading Deepgram's live results (REHEARSAL.md §4.2). Pure: no DOM, no network.
// Deepgram sends guesses for the newest stretch of audio, then a final result for it; each word
// comes with its start and end in the audio, which is what the delivery checks need.

/** A word Deepgram has settled, with its place in the audio in ms (pauses send no audio). */
export type TimedWord = { word: string; startMs: number; endMs: number };

export type ListenSettings = { listenUrl: string; model: string; language: string };

const MAX_TERMS = 50; // Deepgram advises 20–50 key terms

/** The streaming address: 16 kHz mono PCM, live guesses, and the must-say terms to listen for. */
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
  for (const term of [...new Set(terms.map((t) => t.trim()).filter(Boolean))].slice(0, MAX_TERMS)) query.append("keyterm", term);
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
      this.finals.push(...words);
      this.guess = [];
      return true;
    }
    const changed = words.map((w) => w.word).join(" ") !== this.guess.map((w) => w.word).join(" ");
    this.guess = words;
    return changed;
  }

  text(): string {
    return [...this.finals, ...this.guess].map((w) => w.word).join(" ");
  }

  finalText(): string {
    return this.finals.map((w) => w.word).join(" ");
  }
}
