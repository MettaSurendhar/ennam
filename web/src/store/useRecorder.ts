import { create } from "zustand";
import { ApiClientError, api } from "../api/client";
import { type BriefLanguage, browserLang, groqLang } from "../prepare/briefLanguage";

type SpeechResultEventLike = Event & {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string; confidence: number };
  }>;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: Event & { error: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

/**
 * What a recording is for, and on which talk. A recording outlives the page that started it (switch pages or tabs and
 * it keeps going); when it stops, only the page it belongs to takes the words, now or when you go back to it.
 */
export type RecordTarget = { kind: "brief" | "fix"; talkId: string } | { kind: "answer"; talkId: string; questionId: string };

/** Recording, paused or being written down: a new recording can't start. */
export const recorderActive = (s: { status: string }): boolean =>
  s.status === "recording" || s.status === "paused" || s.status === "transcribing";

/** Busy: active, or holding words for the page they belong to. A page that opens now leaves the recorder alone. */
export const recorderBusy = (s: { status: string; target: RecordTarget | null }): boolean => recorderActive(s) || s.target !== null;

type RecorderState = {
  status: "idle" | "recording" | "paused" | "transcribing" | "stopped";
  target: RecordTarget | null;
  language: BriefLanguage;
  transcript: string;
  lowConfidence: string[];
  elapsedMs: number;
  level: number;
  error: string | null;
  supported: boolean;
  groqAvailable: boolean;
  recordingMode: "browser" | "groq";
  setLanguage: (language: BriefLanguage) => void;
  setGroqAvailable: (available: boolean) => void;
  setTranscript: (text: string) => void;
  start: (target: RecordTarget) => Promise<void>;
  /** The page the recording belongs to has taken its words. */
  consume: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  reset: () => void;
};

/** After Stop, the browser's recogniser gets this long, at least, to send its last words, and this long at most. */
const STOP_SETTLE_MS = 300;
const STOP_MAX_MS = 2000;

let recognition: SpeechRecognitionLike | null = null;
let mediaRecorder: MediaRecorder | null = null;
let recordingChunks: Blob[] = [];
let stream: MediaStream | null = null;
let audioContext: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let animationFrame = 0;
let timerInterval = 0;
let recordingStartedAt = 0;
let elapsedBeforePause = 0;
let finalTranscript = "";
let interimTranscript = "";
let recordingGeneration = 0;
const processedFinals = new Set<string>();

function stopAudioMonitor(): void {
  cancelAnimationFrame(animationFrame);
  for (const track of stream?.getTracks() ?? []) track.stop();
  stream = null;
  void audioContext?.close();
  audioContext = null;
  analyser = null;
  window.clearInterval(timerInterval);
}

function supportsGroqRecording(): boolean {
  return Boolean(window.MediaRecorder && navigator.mediaDevices?.getUserMedia);
}

function updateSupported(available: boolean): boolean {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition || (available && supportsGroqRecording()));
}

/** In a hidden tab the browser may refuse to restart its recogniser: try again once the tab is back. */
function restartWhenVisible(start: () => void): void {
  try {
    start();
  } catch {
    const again = () => { if (document.visibilityState !== "visible") return; document.removeEventListener("visibilitychange", again); try { start(); } catch { /* stopped meanwhile */ } };
    document.addEventListener("visibilitychange", again);
    again();
  }
}

export const useRecorder = create<RecorderState>((set, get) => ({
  status: "idle",
  target: null,
  language: "auto",
  transcript: "",
  lowConfidence: [],
  elapsedMs: 0,
  level: 0,
  error: null,
  supported: updateSupported(false),
  groqAvailable: false,
  recordingMode: "browser",

  setLanguage: (language) => set({ language }),
  setGroqAvailable: (available) => {
    const groqAvailable = available && supportsGroqRecording();
    set({ groqAvailable, supported: updateSupported(groqAvailable) });
  },
  setTranscript: (transcript) => {
    finalTranscript = transcript;
    interimTranscript = "";
    set({ transcript });
  },

  consume: () => set({ target: null }),

  start: async (target) => {
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    const language = get().language;
    const useGroq = get().groqAvailable && supportsGroqRecording();
    if (!useGroq && !Recognition) {
      set({ error: "This browser can't record speech. Paste or type your explanation instead, or open the app in Chrome." });
      return;
    }

    const generation = ++recordingGeneration;
    try {
      const currentStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (generation !== recordingGeneration) {
        for (const track of currentStream.getTracks()) track.stop();
        return;
      }
      stream = currentStream;
      audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(currentStream);
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const values = new Uint8Array(analyser.frequencyBinCount);

      const sampleLevel = () => {
        analyser?.getByteFrequencyData(values);
        const average = values.reduce((sum, value) => sum + value, 0) / values.length;
        set({ level: Math.min(1, average / 80) });
        animationFrame = requestAnimationFrame(sampleLevel);
      };
      sampleLevel();

      // Every recording starts fresh: only what is said now (a brief said earlier isn't the start of an answer).
      finalTranscript = "";
      interimTranscript = "";
      processedFinals.clear();
      set({ transcript: "", lowConfidence: [] });
      elapsedBeforePause = 0;

      if (useGroq) {
        const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"]
          .find((type) => MediaRecorder.isTypeSupported(type));
        mediaRecorder = mimeType
          ? new MediaRecorder(currentStream, { mimeType })
          : new MediaRecorder(currentStream);
        const currentRecorder = mediaRecorder;
        recordingChunks = [];
        currentRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) recordingChunks.push(event.data);
        };
        currentRecorder.onerror = () => {
          if (generation !== recordingGeneration) return;
          recordingGeneration += 1;
          stopAudioMonitor();
          mediaRecorder = null;
          set({ status: "stopped", level: 0, error: "The audio recording failed. Try again or type your explanation." });
        };
        currentRecorder.onstop = () => {
          const blob = new Blob(recordingChunks, { type: currentRecorder.mimeType || "audio/webm" });
          recordingChunks = [];
          if (mediaRecorder === currentRecorder) mediaRecorder = null;
          stopAudioMonitor();
          if (generation !== recordingGeneration) return;
          if (!blob.size) {
            set({ status: "stopped", level: 0, error: "No audio was captured. Try recording again or type your explanation." });
            return;
          }

          set({ status: "transcribing", level: 0, error: null });
          // "Tamil or Tanglish" is written down in English letters (server/src/stt/groq.ts).
          void api.transcribeAudio(blob, groqLang(language)).then(({ text }) => {
            if (generation !== recordingGeneration) return;
            finalTranscript = [finalTranscript.trim(), text.trim()].filter(Boolean).join(" ");
            set({ transcript: finalTranscript, status: "stopped", error: null });
          }).catch((error: unknown) => {
            if (generation !== recordingGeneration) return;
            set({
              status: "stopped",
              error: error instanceof ApiClientError
                ? error.message
                : "Groq transcription failed. Try recording again or type your explanation.",
            });
          });
        };
        currentRecorder.start();
        // The target is set with the status, never before: a page must not take the last recording's words for this one.
        set({ status: "recording", target, recordingMode: "groq", elapsedMs: 0, error: null });
      } else if (Recognition) {
        recognition = new Recognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = browserLang(language);
        recognition.onresult = (event) => {
          if (generation !== recordingGeneration) return;
          let finalText = "";
          let interimText = "";
          const low: string[] = [];
          for (let index = event.resultIndex; index < event.results.length; index += 1) {
            const result = event.results[index];
            if (!result) continue;
            const alternative = result[0];
            if (alternative.confidence > 0 && alternative.confidence < 0.75) low.push(alternative.transcript);
            if (result.isFinal) {
              const text = alternative.transcript.trim();
              const key = `${index}:${text}`;
              if (!processedFinals.has(key)) {
                processedFinals.add(key);
                finalText += `${text} `;
              }
            } else {
              interimText += alternative.transcript;
            }
          }
          finalTranscript += finalText;
          interimTranscript = interimText;
          set((state) => ({
            transcript: `${finalTranscript}${interimTranscript}`,
            lowConfidence: [...new Set([...state.lowConfidence, ...low])],
          }));
        };
        recognition.onerror = (event) => {
          if (generation !== recordingGeneration) return;
          if (event.error === "not-allowed" || event.error === "service-not-allowed") {
            set({ error: "Microphone access is blocked. Allow it in the browser's site settings, then press Record again.", status: "idle", target: null });
          } else if (event.error === "no-speech") {
            set({ error: "I couldn't hear that clearly. Move closer to the phone and record the last part again." });
          } else {
            set({ error: "This browser couldn't record speech. Paste or type your explanation instead." });
          }
        };
        recognition.onend = () => {
          const current = recognition;
          if (generation === recordingGeneration && get().status === "recording" && current) restartWhenVisible(() => current.start());
        };
        recognition.start();
        set({ status: "recording", target, recordingMode: "browser", elapsedMs: 0, error: null });
      } else {
        throw new Error("Speech recognition is unavailable.");
      }

      recordingStartedAt = Date.now();
      timerInterval = window.setInterval(() => {
        if (get().status === "recording") set({ elapsedMs: elapsedBeforePause + Date.now() - recordingStartedAt });
      }, 250);
    } catch (error) {
      if (generation !== recordingGeneration) return;
      recognition?.abort();
      recognition = null;
      if (mediaRecorder) {
        mediaRecorder.onstop = null;
        mediaRecorder.onerror = null;
        mediaRecorder.ondataavailable = null;
        if (mediaRecorder.state !== "inactive") mediaRecorder.stop();
      }
      stopAudioMonitor();
      mediaRecorder = null;
      recordingChunks = [];
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        set({ error: "Microphone access is blocked. Allow it in the browser's site settings, then press Record again.", status: "idle", target: null });
      } else {
        set({ error: "I couldn't start recording. Check microphone access and try again.", status: "idle", target: null });
      }
    }
  },

  pause: () => {
    if (get().recordingMode === "groq" && mediaRecorder?.state === "recording") {
      mediaRecorder.pause();
    } else {
      recognition?.stop();
    }
    elapsedBeforePause = get().elapsedMs;
    window.clearInterval(timerInterval);
    set({ status: "paused" });
  },

  resume: () => {
    if (get().recordingMode === "groq" && mediaRecorder?.state === "paused") {
      mediaRecorder.resume();
    } else {
      recognition?.start();
    }
    recordingStartedAt = Date.now();
    timerInterval = window.setInterval(() => {
      if (get().status === "recording") set({ elapsedMs: elapsedBeforePause + Date.now() - recordingStartedAt });
    }, 250);
    set({ status: "recording" });
  },

  stop: () => {
    window.clearInterval(timerInterval);
    if (get().recordingMode === "groq" && mediaRecorder && mediaRecorder.state !== "inactive") {
      set({ status: "transcribing", level: 0, error: null });
      mediaRecorder.stop();
      return;
    }
    // The browser can still send the last words after stop(): wait for its end (at least a moment, at most
    // STOP_MAX_MS), writing it down meanwhile, so the words said just before Stop are kept.
    const current = recognition;
    recognition = null;
    stopAudioMonitor();
    if (!current) { set({ status: "stopped", level: 0 }); return; }
    const generation = recordingGeneration;
    let ended = false;
    let settled = false;
    const finish = () => { if (generation === recordingGeneration && get().status === "transcribing") set({ status: "stopped" }); };
    current.onend = () => { ended = true; if (settled) finish(); };
    window.setTimeout(() => { settled = true; if (ended) finish(); }, STOP_SETTLE_MS);
    window.setTimeout(finish, STOP_MAX_MS);
    set({ status: "transcribing", level: 0 });
    current.stop();
  },

  reset: () => {
    recordingGeneration += 1;
    recognition?.abort();
    recognition = null;
    if (mediaRecorder) {
      mediaRecorder.onstop = null;
      mediaRecorder.onerror = null;
      mediaRecorder.ondataavailable = null;
      if (mediaRecorder.state !== "inactive") mediaRecorder.stop();
    }
    mediaRecorder = null;
    recordingChunks = [];
    stopAudioMonitor();
    finalTranscript = "";
    interimTranscript = "";
    elapsedBeforePause = 0;
    processedFinals.clear();
    set({ status: "idle", target: null, transcript: "", lowConfidence: [], elapsedMs: 0, level: 0, error: null });
  },
}));
