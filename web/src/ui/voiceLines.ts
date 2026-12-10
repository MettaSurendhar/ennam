// The talk's text as lines for the model voice (Gemini TTS, server/src/routes/tts.ts): each at most
// MAX_LINE characters, split at sentence ends. Marks become what the model voice reads: *stress* in capitals,
// ~slow~ phrases listed as slow, " / " and " // " as Gemini's short and long pause tags.

export const MAX_LINE = 380;

export type VoiceLine = { text: string; slow: string[]; plain: string };

const sentences = (text: string): string[] => text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

/** Sentences joined into lines of at most `max` characters; a longer sentence is split at word ends. */
function chunks(text: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  const push = (piece: string) => {
    if (!line) line = piece;
    else if (`${line} ${piece}`.length <= max) line = `${line} ${piece}`;
    else { out.push(line); line = piece; }
  };
  for (const sentence of sentences(text)) {
    if (sentence.length <= max) { push(sentence); continue; }
    for (const word of sentence.split(/\s+/)) push(word);
  }
  if (line) out.push(line);
  return out;
}

function toLine(line: string): VoiceLine {
  // The route takes no tags but the pauses, so any < or > in the talk goes first.
  const marked = line.replace(/[<>]/g, "");
  const slow = [...marked.matchAll(/~([^~]+)~/g)].map((m) => m[1]!.replace(/\*/g, "").replace(/[.,;:!?]+$/, "").trim()).filter(Boolean);
  const text = marked
    .replace(/\*([^*]+)\*/g, (_, words: string) => words.toUpperCase())
    .replace(/~/g, "")
    .replace(/\s\/\/\s/g, " <long pause> ")
    .replace(/\s\/\s/g, " <short pause> ")
    .replace(/\s+/g, " ")
    .trim();
  const plain = marked.replace(/[*~]/g, "").replace(/\s\/\/?\s/g, " ").replace(/\s+/g, " ").trim();
  return { text, slow: slow.slice(0, 5), plain };
}

/** The lines to read for a marked text (a part, or the whole talk). */
export function voiceLines(marked: string, max = MAX_LINE): VoiceLine[] {
  // Split on the marked text with room for the pause tags, then convert each line.
  return chunks(marked, max - 60).map(toLine);
}
