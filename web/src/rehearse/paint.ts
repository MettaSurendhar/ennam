// Painting the stage (REHEARSAL.md §7): words are rendered once; every result only changes the
// classes that changed, through the DOM. React doesn't re-render for recognition events.
import type { DeliveryResult } from "./delivery";
import { displayState } from "./matcher";
import type { Script, WordState } from "./types";

const MANUAL_SCROLL_PAUSE_MS = 4000;

export class StagePainter {
  private readonly words: HTMLElement[];
  private readonly lines: HTMLElement[];
  private readonly lineOf: number[];
  private readonly classes: string[];
  private readonly base: string[];
  private currentLine = -1;
  private manualUntil = 0;
  private last: { states: WordState[]; pos: number; running: boolean };
  private pending: ReadonlySet<number> = new Set();
  private slowMiss: ReadonlySet<number> = new Set();

  constructor(private readonly root: HTMLElement, private readonly prompter: HTMLElement, private readonly script: Script) {
    this.words = Array.from(root.querySelectorAll<HTMLElement>("[data-w]"));
    this.lines = Array.from(root.querySelectorAll<HTMLElement>("[data-ln]"));
    this.lineOf = new Array<number>(script.words.length).fill(-1);
    this.lines.forEach((line, li) => line.querySelectorAll<HTMLElement>("[data-w]").forEach((w) => { this.lineOf[Number(w.dataset.w)] = li; }));
    this.base = script.words.map((w) => `w${w.stress ? " st" : ""}${w.slow ? " sl" : ""}`);
    this.classes = this.words.map((el) => el.className);
    this.last = { states: new Array<WordState>(script.words.length).fill("up"), pos: 0, running: false };
    const pause = () => { this.manualUntil = Date.now() + MANUAL_SCROLL_PAUSE_MS; };
    prompter.addEventListener("wheel", pause, { passive: true });
    prompter.addEventListener("touchmove", pause, { passive: true });
  }

  /**
   * states: from matchHeard, or all "up" on the Timer; pos: the next word to say.
   * Gold means said: small words passed without being heard show dim, not gold.
   */
  paint(states: WordState[], pos: number, running: boolean): void {
    this.last = { states, pos, running };
    const words = this.script.words;
    for (let i = 0; i < words.length; i++) {
      const shown = displayState(states, words, i);
      const state = shown === "bad" || (shown === "up" && this.pending.has(i)) ? " bad" : shown === "ok" ? (states[i] === "skip" ? " skip" : " ok") : "";
      const cls = (this.base[i] ?? "w") + state + (this.slowMiss.has(i) ? " slow-miss" : "") + (running && i === pos ? " cur" : "");
      const el = this.words[i];
      if (el && this.classes[i] !== cls) {
        el.className = cls;
        this.classes[i] = cls;
      }
    }
    this.paintLine(running ? this.lineOf[pos] ?? -1 : -1);
    this.paintTrack(states, pos, running);
  }

  /** Words left on a line the speaker has moved on from (REHEARSAL.md §6.1): shown red until said. */
  setPending(pending: ReadonlySet<number>): void {
    if (sameSet(pending, this.pending)) return;
    this.pending = pending;
    this.paint(this.last.states, this.last.pos, this.last.running);
  }

  /** Full pauses (the dot) and slow phrases, judged from timing (REHEARSAL.md §6.2). */
  setDelivery(delivery: DeliveryResult): void {
    for (const p of delivery.pauses) {
      const dot = this.root.querySelector<HTMLElement>(`[data-pause="${p.mark.after}"]`);
      if (dot) dot.className = `pulli${p.status === "rushed" ? " miss" : p.status === "held" ? " held" : ""}`;
    }
    const slowMiss = new Set<number>();
    for (const s of delivery.slows) if (s.status === "rushed") for (let i = s.mark.start; i <= s.mark.end; i++) slowMiss.add(i);
    if (sameSet(slowMiss, this.slowMiss)) return;
    this.slowMiss = slowMiss;
    this.paint(this.last.states, this.last.pos, this.last.running);
  }

  reset(): void {
    this.pending = new Set();
    this.slowMiss = new Set();
    this.root.querySelectorAll<HTMLElement>("[data-pause]").forEach((dot) => { dot.className = "pulli"; });
    this.paint(new Array<WordState>(this.script.words.length).fill("up"), 0, false);
  }

  private paintLine(line: number): void {
    if (line === this.currentLine) return;
    this.lines[this.currentLine]?.classList.remove("now");
    this.currentLine = line;
    const el = this.lines[line];
    if (!el) return;
    el.classList.add("now");
    if (Date.now() < this.manualUntil) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.prompter.scrollTo({ top: Math.max(0, el.offsetTop - this.prompter.clientHeight * 0.38), behavior: reduce ? "auto" : "smooth" });
  }

  private paintTrack(states: WordState[], pos: number, running: boolean): void {
    const segs = this.script.segs;
    const curSeg = this.script.words[pos]?.seg ?? segs.length;
    segs.forEach((g, si) => {
      const dot = this.root.querySelector<HTMLElement>(`[data-tk="${si}"]`);
      if (dot) {
        const missed = states.slice(g.start, g.end).includes("bad");
        dot.className = si === curSeg && running ? "now" : si < curSeg && pos > 0 ? (missed ? "miss" : "done") : "";
      }
      const link = this.root.querySelector<HTMLElement>(`[data-tl="${si}"]`);
      if (link) link.className = pos > 0 && si <= curSeg ? "done" : "";
    });
  }
}

function sameSet(a: ReadonlySet<number>, b: ReadonlySet<number>): boolean {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}
