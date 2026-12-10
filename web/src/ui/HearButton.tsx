import { canSpeak, stopSpeaking, toggleSpeak, useSpeech } from "./speak";
import { Icon } from "./Icon";

/** "Hear" that becomes "Pause" while it plays and "Resume" when paused; Stop appears while it's on. */
export function HearButton({ id, text, label = "Hear", className = "tbtn", what, stop = true }: {
  id: string; text: string; label?: string; className?: string; what: string; stop?: boolean;
}): React.ReactElement | null {
  const playing = useSpeech((s) => s.playing === id);
  const paused = useSpeech((s) => s.paused);
  const loading = useSpeech((s) => s.loading);
  if (!canSpeak()) return null;
  const state = !playing ? "idle" : paused ? "paused" : "playing";
  const name = state === "playing" ? (loading ? "Loading" : "Pause") : state === "paused" ? "Resume" : label;
  return (
    <>
      <button type="button" className={className} aria-label={`${name} ${what}`} aria-pressed={state === "playing"} aria-busy={playing && loading}
        onClick={() => toggleSpeak(id, text)}>
        <Icon name={state === "playing" ? "pause" : state === "paused" ? "play" : "volume"} size={className.includes("lg") ? undefined : "sm"} />
        <span className={className.includes("tbtn") ? "only-d" : undefined}>{name}</span>
      </button>
      {playing && stop && (
        <button type="button" className={className} aria-label={`Stop ${what}`} onClick={stopSpeaking}><Icon name="stop" size="sm" /></button>
      )}
    </>
  );
}
