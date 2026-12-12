import type { VoiceUse } from "../api/client";
import { canSpeak, stopSpeaking, toggleSpeak, useSpeech } from "./speak";
import { Icon } from "./Icon";

/**
 * "Hear" that becomes Pause while it plays and Resume when paused, as icons only (their names stay for screen
 * readers). While the voice is being fetched it shows a breathing sound wave and "Clearing its throat…".
 * Stop appears while it's on.
 */
export function HearButton({ id, text, use, label = "Hear", className = "tbtn", what, stop = true }: {
  /** Which Gemini key list reads it: the whole talk, one part, or the report's missed words. */
  id: string; text: string; use: VoiceUse; label?: string; className?: string; what: string; stop?: boolean;
}): React.ReactElement | null {
  const playing = useSpeech((s) => s.playing === id);
  const paused = useSpeech((s) => s.paused);
  const loading = useSpeech((s) => s.loading);
  if (!canSpeak()) return null;
  const state = !playing ? "idle" : paused ? "paused" : "playing";
  const warming = state === "playing" && loading;
  const name = state === "playing" ? (loading ? "Getting the voice ready" : "Pause") : state === "paused" ? "Resume" : label;
  const spoken = warming ? `${name}${what ? ` for ${what}` : ""}` : `${name} ${what}`.trim();
  const size = className.includes("lg") ? undefined : "sm";
  return (
    <>
      <button type="button" className={`${className} hear${state === "idle" ? "" : " on"}`} aria-label={spoken} aria-pressed={state === "playing"} aria-busy={warming}
        title={state === "idle" ? undefined : name} onClick={() => toggleSpeak(id, text, use)}>
        {warming ? (
          <>
            <span className="warm-wave" aria-hidden="true"><i /><i /><i /><i /></span>
            <span className="warm-l">Clearing its throat…</span>
          </>
        ) : (
          <>
            <Icon name={state === "playing" ? "pause" : state === "paused" ? "play" : "volume"} size={size} />
            {state === "idle" && <span className={className.includes("tbtn") ? "only-d" : undefined}>{label}</span>}
          </>
        )}
      </button>
      {playing && stop && (
        <button type="button" className={className} aria-label={`Stop ${what}`.trim()} title="Stop" onClick={stopSpeaking}><Icon name="stop" size="sm" /></button>
      )}
    </>
  );
}
