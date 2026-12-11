/** What the speaker will speak in. "auto": Ennam finds out from the recording. */
export type BriefLanguage = "auto" | "ta-IN" | "en-IN";

// Groq's Whisper detects the language when it's sent none (server/src/stt/groq.ts). The browser's own
// speech service can't, so there "auto" listens for Tamil, which also hears the English words of Tanglish.
export const browserLang = (language: BriefLanguage): string => (language === "auto" ? "ta-IN" : language);

export const groqLang = (language: BriefLanguage): "auto" | "ta-Latn" | "en" =>
  language === "auto" ? "auto" : language === "ta-IN" ? "ta-Latn" : "en";

/** Who writes the brief down, and with which language. */
export function recorderNote(groq: boolean, language: BriefLanguage): string {
  if (groq) return "After you stop, the audio goes to Groq to be written down.";
  if (language === "auto") return "Your browser's speech service writes it down as you speak. It listens for Tamil and Tanglish; choose English above if you'll speak only English.";
  return "Your browser's speech service writes it down as you speak.";
}
