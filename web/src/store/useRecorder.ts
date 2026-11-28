import { create } from "zustand";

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

type RecorderState = {
  status: "idle" | "recording" | "paused" | "stopped";
  language: "ta-IN" | "en-IN";
  transcript: string;
  lowConfidence: string[];
  elapsedMs: number;
  level: number;
  error: string | null;
  supported: boolean;
  setLanguage: (language: "ta-IN" | "en-IN") => void;
  setTranscript: (text: string) => void;
  start: () => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  reset: () => void;
};

let recognition: SpeechRecognitionLike | null = null;
let stream: MediaStream | null = null;
let audioContext: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let animationFrame = 0;
let timerInterval = 0;
let recordingStartedAt = 0;
let elapsedBeforePause = 0;
let finalTranscript = "";
let interimTranscript = "";
const processedFinals = new Set<string>();

function stopAnalyser(): void {
  cancelAnimationFrame(animationFrame);
  for (const track of stream?.getTracks() ?? []) track.stop();
  stream = null;
  void audioContext?.close();
  audioContext = null;
  analyser = null;
  window.clearInterval(timerInterval);
}

export const useRecorder = create<RecorderState>((set, get) => ({
  status: "idle",
  language: "ta-IN",
  transcript: "",
  lowConfidence: [],
  elapsedMs: 0,
  level: 0,
  error: null,
  supported: Boolean(window.SpeechRecognition || window.webkitSpeechRecognition),

  setLanguage: (language) => set({ language }),
  setTranscript: (transcript) => {
    finalTranscript = transcript;
    interimTranscript = "";
    set({ transcript });
  },

  start: async () => {
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      set({ error: "This browser can't record speech. Paste or type your explanation instead, or open the app in Chrome." });
      return;
    }

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(stream);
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

      recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = get().language;
      recognition.onresult = (event) => {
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
          }
          else interimText += alternative.transcript;
        }
        finalTranscript += finalText;
        interimTranscript = interimText;
        set((state) => ({
          transcript: `${finalTranscript}${interimTranscript}`,
          lowConfidence: [...new Set([...state.lowConfidence, ...low])],
        }));
      };
      recognition.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          set({ error: "Microphone access is blocked. Allow it in the browser's site settings, then press Record again.", status: "idle" });
        } else if (event.error === "no-speech") {
          set({ error: "I couldn't hear that clearly. Move closer to the phone and record the last part again." });
        } else {
          set({ error: "This browser couldn't record speech. Paste or type your explanation instead." });
        }
      };
      recognition.onend = () => {
        if (get().status === "recording") recognition?.start();
      };

      recognition.start();
      set({ status: "recording", elapsedMs: 0, error: null });
      recordingStartedAt = Date.now();
      elapsedBeforePause = 0;
      finalTranscript = get().transcript;
      interimTranscript = "";
      processedFinals.clear();
      timerInterval = window.setInterval(() => {
        if (get().status === "recording") set({ elapsedMs: elapsedBeforePause + Date.now() - recordingStartedAt });
      }, 250);
    } catch (error) {
      stopAnalyser();
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        set({ error: "Microphone access is blocked. Allow it in the browser's site settings, then press Record again.", status: "idle" });
      } else {
        set({ error: "I couldn't hear that clearly. Move closer to the phone and record the last part again.", status: "idle" });
      }
    }
  },

  pause: () => {
    recognition?.stop();
    elapsedBeforePause = get().elapsedMs;
    window.clearInterval(timerInterval);
    set({ status: "paused" });
  },

  resume: () => {
    recognition?.start();
    recordingStartedAt = Date.now();
    timerInterval = window.setInterval(() => {
      if (get().status === "recording") set({ elapsedMs: elapsedBeforePause + Date.now() - recordingStartedAt });
    }, 250);
    set({ status: "recording" });
  },

  stop: () => {
    recognition?.stop();
    recognition = null;
    stopAnalyser();
    set({ status: "stopped", level: 0 });
  },

  reset: () => {
    recognition?.abort();
    recognition = null;
    stopAnalyser();
    finalTranscript = "";
    interimTranscript = "";
    elapsedBeforePause = 0;
    processedFinals.clear();
    set({ status: "idle", transcript: "", lowConfidence: [], elapsedMs: 0, level: 0, error: null });
  },
}));
