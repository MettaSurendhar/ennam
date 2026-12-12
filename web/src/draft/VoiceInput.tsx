import { useEffect, useRef } from "react";
import { api } from "../api/client";
import { useHoldSpace } from "../prepare/useHoldSpace";
import { useRecorder } from "../store/useRecorder";
import { fmt } from "../talk/model";
import { Icon } from "../ui/Icon";

// Say a fix instead of typing it (K6): the same recorder as Prepare, so Tanglish comes back in English
// letters. When the recording ends, its words go to `onText`. On a keyboard, holding Space does the same,
// as on Prepare; Space inside a text box or on a button still types or presses.
export function VoiceInput({ onText, disabled, big = false }: { onText: (text: string) => void; disabled: boolean; big?: boolean }): React.ReactElement | null {
  const recorder = useRecorder();
  const recording = recorder.status === "recording" || recorder.status === "paused";
  useHoldSpace(recorder.supported && !disabled,
    () => { if (useRecorder.getState().status === "idle") void useRecorder.getState().start(); },
    () => { if (useRecorder.getState().status === "recording") useRecorder.getState().stop(); });

  useEffect(() => {
    recorder.reset();
    let live = true;
    void api.getHealth().then((h) => { if (live) recorder.setGroqAvailable(h.stt.groqConfigured); }).catch(() => recorder.setGroqAvailable(false));
    return () => { live = false; };
  }, []);

  // Only a recording seen here: one that ended before this mounted (a brief spoken on Prepare) isn't a change.
  const sawRecording = useRef(false);
  useEffect(() => {
    if (recorder.status === "recording") sawRecording.current = true;
    if (recorder.status !== "stopped" || !sawRecording.current) return;
    sawRecording.current = false;
    if (recorder.transcript.trim()) onText(recorder.transcript.trim());
    if (!recorder.error) recorder.reset();
  }, [recorder.status]);

  if (!recorder.supported) return null;
  if (recorder.status === "transcribing") {
    return <span className="row muted" style={{ gap: 6, flex: "none", fontSize: 13 }}><span className="spin" /> Writing it down…</span>;
  }
  if (big) {
    const label = recording ? `Stop, ${fmt(recorder.elapsedMs / 1000)} recorded` : "Say the change";
    return (
      <button type="button" className={`dock-mic${recording ? " on" : ""}`} aria-label={label} disabled={disabled}
          onClick={recording ? recorder.stop : () => void recorder.start()}>
          <span className="dm-ic" aria-hidden="true"><Icon name={recording ? "stop" : "mic"} /></span>
          <span className="dm-l">{recording ? "Listening… tap to stop" : "Say a change"}</span>
      </button>
    );
  }
  return recording ? (
    <button type="button" className="mic sm on" aria-label={`Stop, ${fmt(recorder.elapsedMs / 1000)} recorded`} title="Stop and use what I said" onClick={recorder.stop}>
      <Icon name="stop" size="sm" />
    </button>
  ) : (
    <button type="button" className="mic sm" aria-label="Say the change" title="Say the change, in any language. Or hold Space and talk." disabled={disabled} onClick={() => void recorder.start()}>
      <Icon name="mic" size="sm" />
    </button>
  );
}
