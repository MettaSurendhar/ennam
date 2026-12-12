// "Watch the demo" (DESIGN.md §5): the speaker's voice, played from a clip. While the demo runs, the
// browser's mic and speech recogniser are stand-ins: the mic streams the clip that is playing (so the run's
// recording, "Play yours", is that clip), and the recogniser "hears" each word of the clip at its time.
// The clips and their word times are made by server/scripts/demo-voice.ps1.

type ClipWord = { word: string; startMs: number; endMs: number };
type Clip = { text: string; durationMs: number; words: ClipWord[]; buffer: AudioBuffer; audio?: string };
type Heard = { text: string; final: boolean }[];
type Listener = (phrases: Heard) => void;

let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
const listeners = new Set<Listener>();
const clips = new Map<string, Promise<Clip>>();
let playing: { source: AudioBufferSourceNode; frame: number } | null = null;
/** When the demo's mic was last opened and its clip started (performance.now()), for the careful pass. */
const times = { micOpenedAt: 0, clipStartedAt: 0, clip: null as Clip | null };

function audio(): { ctx: AudioContext; bus: GainNode } {
  ctx ??= new AudioContext();
  bus ??= ctx.createGain();
  return { ctx, bus };
}

export async function loadClip(name: string): Promise<Clip> {
  let clip = clips.get(name);
  if (!clip) {
    clip = (async () => {
      const meta = await fetch(`/demo/${name}.json`).then((r) => r.json() as Promise<Omit<Clip, "buffer">>);
      // A recording of the developer's own voice may be M4A or MP3 (scripts/demo-timings.ts); the browser decodes it.
      const sound = await fetch(`/demo/${meta.audio ?? `${name}.wav`}`).then((r) => r.arrayBuffer());
      return { ...meta, buffer: await audio().ctx.decodeAudioData(sound) };
    })();
    clips.set(name, clip);
  }
  return clip;
}

/** The clip's words as written (with punctuation), when the timings match the text word for word. */
function written(clip: Clip): string[] {
  const tokens = clip.text.split(/\s+/).filter(Boolean);
  return tokens.length === clip.words.length ? tokens : clip.words.map((w) => w.word);
}

/** Plays a clip aloud and into the mic, and the recogniser hears it word by word. Resolves when it ends. */
export async function say(name: string): Promise<void> {
  const clip = await loadClip(name);
  const { ctx: c, bus: b } = audio();
  await c.resume();
  stopSaying();
  const source = c.createBufferSource();
  source.buffer = clip.buffer;
  source.connect(c.destination);
  source.connect(b);
  const words = written(clip);
  const startedAt = c.currentTime;
  times.clipStartedAt = performance.now();
  times.clip = clip;
  let shown = 0;
  return new Promise((resolve) => {
    const tick = (): void => {
      const ms = (c.currentTime - startedAt) * 1000;
      let next = shown;
      while (next < clip.words.length && clip.words[next]!.startMs <= ms) next += 1;
      if (next !== shown) { shown = next; heard(words.slice(0, shown)); }
      if (playing) playing.frame = requestAnimationFrame(tick);
    };
    source.onended = () => {
      if (playing?.source === source) { cancelAnimationFrame(playing.frame); playing = null; }
      heard(words, true);
      resolve();
    };
    playing = { source, frame: requestAnimationFrame(tick) };
    source.start();
  });
}

export function stopSaying(): void {
  if (!playing) return;
  cancelAnimationFrame(playing.frame);
  playing.source.onended = null;
  try { playing.source.stop(); } catch { /* already stopped */ }
  playing = null;
}

export const pauseVoice = (): Promise<void> => ctx?.suspend() ?? Promise.resolve();
export const resumeVoice = (): Promise<void> => ctx?.resume() ?? Promise.resolve();

/** Sentences so far: each finished one is final, the one being said is still a guess. */
function heard(words: string[], ended = false): void {
  const phrases: Heard = [];
  let current: string[] = [];
  for (const word of words) {
    current.push(word);
    if (/[.?!]$/.test(word)) { phrases.push({ text: current.join(" "), final: true }); current = []; }
  }
  if (current.length) phrases.push({ text: current.join(" "), final: ended });
  listeners.forEach((listen) => listen(phrases));
}

/** The careful pass's words for the run just recorded: the clip's times, on the recording's clock. */
export function recordedWords(): { word: string; startMs: number; endMs: number }[] {
  const clip = times.clip;
  if (!clip) return [];
  const offset = Math.max(0, times.clipStartedAt - times.micOpenedAt);
  return clip.words.map((w) => ({ word: w.word.toLowerCase().replace(/[^a-z0-9']/g, ""), startMs: Math.round(w.startMs + offset), endMs: Math.round(w.endMs + offset) }))
    .filter((w) => w.word);
}

/** A stand-in for getUserMedia: a fresh stream of whatever the demo is saying. */
export function demoStream(): MediaStream {
  const { ctx: c, bus: b } = audio();
  const out = c.createMediaStreamDestination();
  b.connect(out);
  times.micOpenedAt = performance.now();
  return out.stream;
}

type ResultEvent = { resultIndex: number; results: ArrayLike<{ isFinal: boolean; length: number; 0: { transcript: string; confidence: number } }> };

/** A stand-in for SpeechRecognition: each instance hears what's said after it starts. */
export class DemoRecognition {
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  lang = "en-IN";
  onstart: (() => void) | null = null;
  onresult: ((event: ResultEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  private listener: Listener | null = null;

  start(): void {
    let skip: number | null = null;
    this.listener = (phrases) => {
      // Only what's said after this start: earlier sentences belong to an earlier session.
      skip ??= Math.max(0, phrases.filter((p) => p.final).length);
      const mine = phrases.slice(skip);
      if (!mine.length) return;
      const results = mine.map((p) => ({ isFinal: p.final, length: 1, 0: { transcript: `${p.text} `, confidence: 0.95 } }));
      this.onresult?.({ resultIndex: 0, results });
    };
    listeners.add(this.listener);
    window.setTimeout(() => this.onstart?.(), 30);
  }
  stop(): void { this.end(); }
  abort(): void { this.end(); }
  private end(): void {
    if (!this.listener) return;
    listeners.delete(this.listener);
    this.listener = null;
    window.setTimeout(() => this.onend?.(), 30);
  }
}
