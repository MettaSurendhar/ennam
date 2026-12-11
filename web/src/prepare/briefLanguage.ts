/** What the speaker will speak in. "auto": Ennam finds out from the recording. */
export type BriefLanguage = "auto" | "ta-IN" | "hi-IN" | "en-IN";

// Groq's Whisper detects the language when it's sent none (server/src/stt/groq.ts). The browser's own
// speech service can't, so there "auto" listens for Tamil, which also hears the English words of Tanglish.
export const browserLang = (language: BriefLanguage): string => (language === "auto" ? "ta-IN" : language);

// Tamil and Hindi picked by hand are written down in English letters (Tanglish, Hinglish).
const GROQ: Record<BriefLanguage, "auto" | "ta-Latn" | "hi-Latn" | "en"> = { auto: "auto", "ta-IN": "ta-Latn", "hi-IN": "hi-Latn", "en-IN": "en" };
export const groqLang = (language: BriefLanguage): "auto" | "ta-Latn" | "hi-Latn" | "en" => GROQ[language];

/** Who writes the brief down, and with which language. */
export function recorderNote(groq: boolean, language: BriefLanguage): string {
  if (groq) return "After you stop, the audio goes to Groq to be written down.";
  if (language === "auto") return "Your browser's speech service writes it down as you speak. It listens for Tamil and Tanglish; choose English or Hindi above if you'll speak that instead.";
  return "Your browser's speech service writes it down as you speak.";
}
