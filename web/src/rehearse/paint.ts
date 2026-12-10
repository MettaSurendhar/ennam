// Painting the stage (REHEARSAL.md §7): words are rendered once; every result only changes the
// classes that changed, through the DOM. React doesn't re-render for recognition events.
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

  constructor(private readonly root: HTMLElement, private readonly prompter: HTMLElement, private readonly script: Script) {
    this.words = Array.from(root.querySelectorAll<HTMLElement>("[data-w]"));
    this.lines = Array.from(root.querySelectorAll<HTMLElement>("[data-ln]"));
    this.lineOf = new Array<number>(script.words.length).fill(-1);
    this.lines.forEach((line, li) => line.querySelectorAll<HTMLElement>("[data-w]").forEach((w) => { this.lineOf[Number(w.dataset.w)] = li; }));
    this.base = script.words.map((w) => `w${w.stress ? " st" : ""}${w.slow ? " sl" : ""}`);
    this.classes = this.words.map((el) => el.className);
    const pause = () => { this.manualUntil = Date.now() + MANUAL_SCROLL_PAUSE_MS; };
    prompter.addEventListener("wheel", pause, { passive: true });
    prompter.addEventListener("touchmove", pause, { passive: true });
  }

  /**
   * states: from matchHeard with missed words shown as not said yet, or all "up" on the Timer;
   * pos: the next word to say. Gold means said: small words passed without being heard show dim.
   * Nothing turns red on the stage: missed words and delivery are shown in the report (§8.1).
   */
  paint(states: WordState[], pos: number, running: boolean): void {
    const words = this.script.words;
    for (let i = 0; i < words.length; i++) {
      const shown = displayState(states, words, i);
      const state = shown === "ok" ? (states[i] === "skip" ? " skip" : " ok") : "";
      const cls = (this.base[i] ?? "w") + state + (running && i === pos ? " cur" : "");
      const el = this.words[i];
      if (el && this.classes[i] !== cls) {
        el.className = cls;
        this.classes[i] = cls;
      }
    }
    this.paintLine(running ? this.lineOf[pos] ?? -1 : -1);
    this.paintProgress(pos);
  }

  reset(): void {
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

  /** The thin bar under the HUD: how far through the talk "You are here" is. */
  private paintProgress(pos: number): void {
    const bar = this.root.querySelector<HTMLElement>("[data-progress]");
    if (!bar) return;
    const pct = Math.round((Math.min(pos, this.script.words.length) / Math.max(1, this.script.words.length)) * 100);
    bar.setAttribute("aria-valuenow", String(pct));
    bar.style.setProperty("--p", `${pct}%`);
  }

}
