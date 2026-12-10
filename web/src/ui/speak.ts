import { create } from "zustand";

// "Hear it": read a part aloud with the browser's own voice (offline, free). An en-IN voice if
// there is one, at 0.95 (REHEARSAL.md §8). Never used while Ennam is listening.
// One thing plays at a time; its button pauses and resumes it (the developer's manual test, 10 Dec).

export const canSpeak = (): boolean => typeof window !== "undefined" && "speechSynthesis" in window;

type SpeechState = { playing: string | null; paused: boolean };
export const useSpeech = create<SpeechState>(() => ({ playing: null, paused: false }));

export function speak(text: string, onEnd?: () => void, key: string = text): void {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang === "en-IN") ?? null;
  if (voice) utterance.voice = voice;
  utterance.lang = "en-IN";
  utterance.rate = 0.95;
  utterance.onend = () => {
    if (useSpeech.getState().playing === key) useSpeech.setState({ playing: null, paused: false });
    onEnd?.();
  };
  useSpeech.setState({ playing: key, paused: false });
  window.speechSynthesis.speak(utterance);
}

/** Play `text` under `key`; the same key again pauses, then resumes. Another key starts over. */
export function toggleSpeak(key: string, text: string): void {
  if (!canSpeak()) return;
  const { playing, paused } = useSpeech.getState();
  if (playing !== key) {
    speak(text, undefined, key);
  } else if (paused) {
    window.speechSynthesis.resume();
    useSpeech.setState({ paused: false });
  } else {
    window.speechSynthesis.pause();
    useSpeech.setState({ paused: true });
  }
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
  useSpeech.setState({ playing: null, paused: false });
}
