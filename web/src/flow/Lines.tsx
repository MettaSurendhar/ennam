import { parseMarks } from "../rehearse/script";

type Word = { word: string; stress: boolean; slow: boolean };
type Line = { words: Word[]; full: boolean };

// The talk as a score (DESIGN.md §8): a new line per phrase, *stress* bold with a marigold band,
// ~slow~ wider letters, and a marigold dot after a full pause.
export function toLines(text: string): Line[] {
  const lines: Line[] = [];
  let current: Word[] = [];
  for (const t of parseMarks(text)) {
    if ("pause" in t) {
      if (current.length) { lines.push({ words: current, full: t.pause === "//" }); current = []; }
      else if (t.pause === "//" && lines.length) lines[lines.length - 1]!.full = true;
      continue;
    }
    current.push(t);
  }
  if (current.length) lines.push({ words: current, full: false });
  return lines;
}

function runs(words: Word[]): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let a = 0;
  while (a < words.length) {
    const first = words[a]!;
    let b = a;
    while (b < words.length && words[b]!.stress === first.stress && words[b]!.slow === first.slow) b++;
    let node: React.ReactNode = words.slice(a, b).map((w) => w.word).join(" ");
    if (first.stress) node = <b className="st">{node}</b>;
    if (first.slow) node = <span className="sl">{node}</span>;
    out.push(<span key={a}>{a > 0 ? " " : ""}{node}</span>);
    a = b;
  }
  return out;
}

// "Key words" keeps each line's first word and its stressed words, with "···" for the rest.
function keyWords(words: Word[]): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let gap = false;
  words.forEach((w, k) => {
    if (k === 0 || w.stress) {
      if (gap) out.push(<span key={`g${k}`} className="dim"> ··· </span>);
      out.push(<span key={k}>{k > 0 && !gap ? " " : ""}{w.stress ? <b className="st">{w.word}</b> : w.word}</span>);
      gap = false;
    } else gap = true;
  });
  if (gap) out.push(<span key="end" className="dim"> ···</span>);
  return out;
}

export function Lines({ text, mode = "full" }: { text: string; mode?: "full" | "key" }): React.ReactElement {
  return (
    <div className={`lines${mode === "key" ? " key" : ""}`}>
      {toLines(text).map((line, i) => (
        <span className={`ln${line.full ? " brk" : ""}`} key={i}>
          {mode === "key" ? keyWords(line.words) : runs(line.words)}
          {line.full && <i className="pulli" title="Pause. Breathe and look up." />}
        </span>
      ))}
    </div>
  );
}
