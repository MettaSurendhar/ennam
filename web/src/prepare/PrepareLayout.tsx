import { FileText } from "lucide-react";
import { talkLanguage } from "../rehearse/score";

const LISTENS_FOR = ["What the talk is for", "Who will listen", "How long it should be", "Anything it must include"];

// Prepare in two columns, as in the mock: what you gave (left) and what Ennam made of it (right).
// "What Ennam understood" (profile, must-say terms, questions) arrives with K2; until then the panel says what to include.
export function PrepareLayout({
  brief,
  hasDraft,
  onOpenDraft,
  children,
}: {
  brief: string | null;
  hasDraft: boolean;
  onOpenDraft: () => void;
  children: React.ReactNode;
}): React.ReactElement {
  const words = brief ? brief.trim().split(/\s+/) : [];
  const quote = words.length > 40 ? `${words.slice(0, 40).join(" ")}…` : words.join(" ");
  const language = brief ? (talkLanguage(brief) === "ta" ? "Tamil or Tanglish" : "English") : null;
  return (
    <div className="prepare-grid">
      <section className="prepare-you" aria-labelledby="prepare-you-title">
        <p className="who you">You</p>
        <h2 id="prepare-you-title">Your brief</h2>
        {children}
      </section>
      <aside className="prepare-ennam" aria-labelledby="prepare-ennam-title">
        <p className="who ennam">Ennam</p>
        <h2 id="prepare-ennam-title">What Ennam needs</h2>
        <div className="card ennam-card">
          <p>Ennam listens for four things. Say them in any order, in any language.</p>
          <ul className="listens-for">
            {LISTENS_FOR.map((item) => <li key={item}>{item}</li>)}
          </ul>
          {brief && (
            <blockquote className="you-said">
              <span>You said · {language}</span>
              <p>“{quote}”</p>
            </blockquote>
          )}
          {hasDraft && (
            <button className="primary" type="button" onClick={onOpenDraft}><FileText size={18} /> See the draft</button>
          )}
        </div>
      </aside>
    </div>
  );
}
