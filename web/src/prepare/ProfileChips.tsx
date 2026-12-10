import { useRef, useState } from "react";
import { addTerm, applyPreset, LENGTHS, MAX_TERMS, PRESETS, STYLES, type TalkProfile } from "../lib/profile";
import { fmt } from "../talk/model";
import { Icon } from "../ui/Icon";

// The profile chips on Prepare (DESIGN.md §10, K3): talk type, audience, style, length and must-say terms,
// chosen by hand. In K2, Ennam proposes the same values from the brief.
export function ProfileChips({ profile, onProfile, terms, onTerms }: {
  profile: TalkProfile;
  onProfile: (profile: TalkProfile) => void;
  terms: string[];
  onTerms: (terms: string[]) => void;
}): React.ReactElement {
  const set = (patch: Partial<TalkProfile>) => onProfile({ ...profile, ...patch });
  return (
    <div className="profile">
      <div>
        <div className="subh"><h3 id="pf-type">What kind of talk</h3></div>
        <div className="chips" role="group" aria-labelledby="pf-type">
          {PRESETS.map((p) => (
            <button type="button" key={p.type} className={`chip${profile.talk_type === p.type ? " on" : ""}`} aria-pressed={profile.talk_type === p.type}
              onClick={() => onProfile(applyPreset(profile, p.type))}>{p.label}</button>
          ))}
        </div>
      </div>
      <div>
        <div className="subh"><h3><label htmlFor="pf-audience">Who will listen</label></h3></div>
        <input id="pf-audience" className="input" type="text" maxLength={60} placeholder="For example: professors, hiring panel, my team"
          value={profile.audience} onChange={(e) => set({ audience: e.target.value })} />
      </div>
      <div className="pf-row">
        <div>
          <div className="subh"><h3 id="pf-style">Style</h3></div>
          <div className="seg" role="group" aria-labelledby="pf-style">
            {STYLES.map((s) => <button type="button" key={s.value} className={profile.jargon === s.value ? "on" : ""} aria-pressed={profile.jargon === s.value} onClick={() => set({ jargon: s.value })}>{s.label}</button>)}
          </div>
        </div>
        <div>
          <div className="subh"><h3 id="pf-length">How long</h3><span className="faint" style={{ fontSize: 13 }}>At a calm pace</span></div>
          <div className="seg" role="group" aria-labelledby="pf-length">
            {LENGTHS.map((s) => <button type="button" key={s} className={profile.target_seconds === s ? "on" : ""} aria-pressed={profile.target_seconds === s} onClick={() => set({ target_seconds: s })}>{fmt(s)}</button>)}
          </div>
        </div>
      </div>
      <div>
        <div className="subh"><h3 id="pf-terms">Must-say terms</h3><span className="faint" style={{ fontSize: 13 }}>Ennam checks the talk says these</span></div>
        <TermChips terms={terms} onTerms={onTerms} />
      </div>
    </div>
  );
}

function TermChips({ terms, onTerms }: { terms: string[]; onTerms: (terms: string[]) => void }): React.ReactElement {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const addRef = useRef<HTMLButtonElement>(null);

  const finish = (keep: boolean) => {
    if (keep) onTerms(addTerm(terms, draft));
    setDraft("");
    setAdding(false);
    addRef.current?.focus();
  };

  return (
    <div className="chips" role="group" aria-labelledby="pf-terms">
      {terms.map((t) => (
        <span className="chip term" key={t}>{t}
          <button type="button" className="x" aria-label={`Remove ${t}`} onClick={() => onTerms(terms.filter((x) => x !== t))}><Icon name="x" size="sm" /></button>
        </span>
      ))}
      {adding ? (
        <form className="term-add" onSubmit={(e) => { e.preventDefault(); finish(true); }}>
          <input className="input" type="text" autoFocus maxLength={60} aria-label="New must-say term" placeholder="A term to say" value={draft}
            onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") finish(false); }} onBlur={() => finish(Boolean(draft.trim()))} />
        </form>
      ) : terms.length < MAX_TERMS && (
        <button type="button" ref={addRef} className="chip add" onClick={() => setAdding(true)}><Icon name="plus" size="sm" /> Add term</button>
      )}
    </div>
  );
}
