// The microphone as 16 kHz samples, for the engines that take raw audio (Groq, Deepgram), and the
// run's recording when the browser listens.
import { CLIP_RATE, downsample } from "./clip";
import { LISTEN_MESSAGES, type ListenError } from "./speech";

export type Mic = { close(): void };

export class MicError extends Error {
  constructor(public readonly kind: ListenError) {
    super(LISTEN_MESSAGES[kind]);
  }
}

export async function openMic(onSamples: (samples: Float32Array) => void): Promise<Mic> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    throw new MicError(name === "NotAllowedError" ? "blocked" : name === "NotFoundError" ? "no-mic" : "other");
  }
  const context = new AudioContext();
  const source = context.createMediaStreamSource(stream);
  // ScriptProcessorNode is deprecated but needs no separate worklet file.
  const node = context.createScriptProcessor(4096, 1, 1);
  const rate = context.sampleRate;
  node.onaudioprocess = (event) => onSamples(downsample(event.inputBuffer.getChannelData(0), rate));
  source.connect(node);
  node.connect(context.destination);
  return {
    close() {
      node.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      void context.close();
    },
  };
}

/** 16-bit PCM, little-endian: what Deepgram's linear16 expects. */
export function toPcm16(samples: Float32Array): ArrayBuffer {
  const out = new DataView(new ArrayBuffer(samples.length * 2));
  samples.forEach((s, i) => out.setInt16(i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return out.buffer;
}

/**
 * The run's recording, kept in memory for the careful pass (REHEARSAL.md §4.3): 16-bit PCM while
 * capturing, nothing while paused. If the mic can't be opened, the run goes on without a recording.
 */
export type Recorder = {
  pause(): void; resume(): void; close(): void; chunks(): ArrayBuffer[]; discard(): void;
  /** When the recording's first sound was captured (performance.now()), or null before any. */
  startedAt(): number | null;
};

export function createRecorder(): Recorder {
  let chunks: ArrayBuffer[] = [];
  let capturing = true;
  let closed = false;
  let mic: Mic | null = null;
  let startedAt: number | null = null;
  void openMic((samples) => {
    if (!capturing || closed) return;
    startedAt ??= performance.now() - (samples.length / CLIP_RATE) * 1000;
    chunks.push(toPcm16(samples));
  })
    .then((m) => { if (closed) m.close(); else mic = m; }, () => { closed = true; });
  return {
    pause: () => { capturing = false; },
    resume: () => { capturing = true; },
    close: () => { closed = true; mic?.close(); mic = null; },
    chunks: () => chunks,
    discard: () => { chunks = []; },
    startedAt: () => startedAt,
  };
}
