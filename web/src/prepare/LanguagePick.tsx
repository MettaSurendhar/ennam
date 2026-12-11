import type React from "react";
import type { BriefLanguage } from "./briefLanguage";

const CHOICES: { value: BriefLanguage; label: string }[] = [
  { value: "auto", label: "Find it for me" },
  { value: "ta-IN", label: "Tamil or Tanglish" },
  { value: "hi-IN", label: "Hindi or Hinglish" },
  { value: "en-IN", label: "English" },
];

/** The language a brief will be spoken in. Closed by default: Ennam finds it, so most speakers never open this. */
export function LanguagePick({ language, onChange }: { language: BriefLanguage; onChange: (language: BriefLanguage) => void }): React.ReactElement {
  const current = CHOICES.find((choice) => choice.value === language) ?? CHOICES[0]!;
  return (
    <details className="langs">
      <summary>Language: {language === "auto" ? "Ennam finds it" : current.label}</summary>
      <div className="seg" role="group" aria-label="You'll speak in">
        {CHOICES.map((choice) => (
          <button key={choice.value} type="button" className={language === choice.value ? "on" : ""} aria-pressed={language === choice.value} onClick={() => onChange(choice.value)}>
            {choice.label}
          </button>
        ))}
      </div>
    </details>
  );
}
