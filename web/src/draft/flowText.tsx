import { parseMarkup } from "../lib/markup";

export function PauseIcon({ kind }: { kind: "short" | "long" }): React.ReactElement {
  return kind === "short" ? (
    <svg className="pause-icon pause-icon-short" viewBox="0 0 12 24" aria-hidden="true"><path d="M6 7v10" /></svg>
  ) : (
    <svg className="pause-icon pause-icon-long" viewBox="0 0 20 24" aria-hidden="true"><path d="M7 6v12M13 6v12" /></svg>
  );
}

// A part's marked text, as shown in Draft and on the printed cue card.
export function renderFlowText(text: string): React.ReactElement[] {
  const parsed = parseMarkup(text);
  if (!parsed.ok) return [<span key="plain">{text}</span>];
  return parsed.tokens.map((token, index) => {
    if (token.type === "text") return <span key={`text-${index}`}>{token.text}</span>;
    if (token.type === "stress") return <strong className="stress-word" key={`stress-${index}`}>{token.text}</strong>;
    if (token.type === "slow") return <span className="slow-word" key={`slow-${index}`}>{token.text}</span>;
    if (token.type === "shortPause") return <span className="flow-short-pause" key={`pause-${index}`} aria-label="short pause"><PauseIcon kind="short" /></span>;
    return <span className="flow-long-pause" key={`pause-${index}`} aria-label="long pause"><PauseIcon kind="long" /></span>;
  });
}
