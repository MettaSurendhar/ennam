import type { Page } from "@playwright/test";

// A fake SpeechRecognition for Playwright (docs/REHEARSAL.md §10.2). It replaces both
// SpeechRecognition and webkitSpeechRecognition. When started it plays the queued lines:
// first an interim result with half the line, then the final result with the whole line,
// 300 ms apart, with `results` accumulating for the whole session as Chrome does. After the
// last line it fires onend. window.__fakeSpeech.say(text) queues more lines; a line "[pause 1200]"
// waits that long, like a speaker pausing.
export async function installFakeSpeech(page: Page, lines: string[]): Promise<void> {
  await page.addInitScript((initial: string[]) => {
    type Result = { transcript: string; isFinal: boolean };
    const queue: string[] = [...initial];
    let current: FakeRecognition | null = null;

    class FakeRecognition {
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      lang = "";
      onstart: (() => void) | null = null;
      onresult: ((event: { results: unknown; resultIndex: number }) => void) | null = null;
      onerror: ((event: { error: string }) => void) | null = null;
      onend: (() => void) | null = null;
      private running = false;
      private busy = false;
      private results: Result[] = [];
      /** The session's end after the queue runs dry; a new line cancels it, as a real recogniser keeps listening. */
      endTimer: ReturnType<typeof setTimeout> | null = null;

      start(): void {
        if (this.running) throw new Error("InvalidStateError: already started");
        this.running = true;
        this.results = [];
        current = this;
        setTimeout(() => { this.onstart?.(); this.pump(); }, 50);
      }
      stop(): void { setTimeout(() => this.end(), 80); }
      abort(): void { this.end(); }

      pump(): void {
        if (!this.running || this.busy) return;
        const line = queue.shift();
        if (line === undefined) { this.endTimer = setTimeout(() => this.end(), 300); return; }
        // "[pause 1200]" waits that long before the next line, like a speaker pausing.
        const wait = /^\[pause (\d+)\]$/.exec(line);
        if (wait) { this.busy = true; setTimeout(() => { this.busy = false; this.pump(); }, Number(wait[1])); return; }
        this.busy = true;
        const words = line.split(" ");
        this.results.push({ transcript: words.slice(0, Math.ceil(words.length / 2)).join(" "), isFinal: false });
        this.emit();
        setTimeout(() => {
          if (!this.running) return;
          this.results[this.results.length - 1] = { transcript: line, isFinal: true };
          this.emit();
          this.busy = false;
          setTimeout(() => this.pump(), 300);
        }, 300);
      }
      private emit(): void {
        const list = this.results.map((r) => Object.assign([{ transcript: r.transcript, confidence: 0.9 }], { isFinal: r.isFinal }));
        // As Chrome: the whole session's results, and resultIndex (here always 0: every result is sent again).
        this.onresult?.({ results: list, resultIndex: 0 });
      }
      private end(): void {
        if (!this.running) return;
        this.running = false;
        this.busy = false;
        if (current === this) current = null;
        this.onend?.();
      }
    }

    const w = window as unknown as Record<string, unknown>;
    w.SpeechRecognition = FakeRecognition;
    w.webkitSpeechRecognition = FakeRecognition;
    w.__fakeSpeech = {
      say: (text: string) => {
        queue.push(text);
        if (current?.endTimer) { clearTimeout(current.endTimer); current.endTimer = null; }
        current?.pump();
      },
    };
  }, lines);
}

/** Removes speech recognition, as in Firefox, to test the Timer fallback. */
export async function removeSpeech(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
}
