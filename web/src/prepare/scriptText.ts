// The same limits as the server (server/src/lib/ownScript.ts), to say what's wrong before sending.
export const MIN_SCRIPT_WORDS = 20;
export const MAX_SCRIPT_WORDS = 700;
const WORDS_PER_MINUTE = 130;

export type ScriptNote = { words: number; ok: boolean; text: string };

/** How long the script is, and what to do when it's too short or too long to rehearse. */
export function scriptNote(text: string): ScriptNote {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return { words, ok: false, text: `${MIN_SCRIPT_WORDS} to ${MAX_SCRIPT_WORDS} words, about 5 minutes at most.` };
  if (words < MIN_SCRIPT_WORDS) return { words, ok: false, text: `${words} of at least ${MIN_SCRIPT_WORDS} words.` };
  if (words > MAX_SCRIPT_WORDS) return { words, ok: false, text: `${words} words. Cut it to ${MAX_SCRIPT_WORDS}, about 5 minutes.` };
  const secs = Math.round((words / WORDS_PER_MINUTE) * 60);
  return { words, ok: true, text: `${words} words, about ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")} to say.` };
}
