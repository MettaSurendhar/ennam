/** What the speaker will speak in. "auto", the default: Tamil, Tanglish or English. */
export type BriefLanguage = "auto" | "ta-IN" | "hi-IN" | "en-IN";

// With Groq, "auto" is written down as Tanglish, which keeps English as it is (server/src/stt/groq.ts). The
// browser's own speech service listens for Tamil, which also hears the English words of Tanglish.
export const browserLang = (language: BriefLanguage): string => (language === "auto" ? "ta-IN" : language);

// Tamil and Hindi picked by hand are written down in English letters (Tanglish, Hinglish).
const GROQ: Record<BriefLanguage, "auto" | "ta-Latn" | "hi-Latn" | "en"> = { auto: "auto", "ta-IN": "ta-Latn", "hi-IN": "hi-Latn", "en-IN": "en" };
export const groqLang = (language: BriefLanguage): "auto" | "ta-Latn" | "hi-Latn" | "en" => GROQ[language];

/** Who writes the brief down, and with which language. */
export function recorderNote(groq: boolean, language: BriefLanguage): string {
  if (groq && language === "auto") return "After you stop, the audio goes to Groq to be written down. Tamil is written in English letters. Speaking Hindi? Choose Hindi or Hinglish above.";
  if (groq) return "After you stop, the audio goes to Groq to be written down.";
  if (language === "auto") return "Your browser's speech service writes it down as you speak. It listens for Tamil and Tanglish; choose English or Hindi above if you'll speak that instead.";
  return "Your browser's speech service writes it down as you speak.";
}
