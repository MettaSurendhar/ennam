// "Hear it": read a part aloud with the browser's own voice (offline, free). An en-IN voice if
// there is one, at 0.95 (REHEARSAL.md §8). Never used while Ennam is listening.

export const canSpeak = (): boolean => typeof window !== "undefined" && "speechSynthesis" in window;

export function speak(text: string, onEnd?: () => void): void {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang === "en-IN") ?? null;
  if (voice) utterance.voice = voice;
  utterance.lang = "en-IN";
  utterance.rate = 0.95;
  if (onEnd) utterance.onend = onEnd;
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}
