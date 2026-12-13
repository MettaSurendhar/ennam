import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api/client";
import { useHoldSpace } from "../prepare/useHoldSpace";
import { recorderActive, recorderBusy, useRecorder } from "../store/useRecorder";
import { fmt } from "../talk/model";
import { Icon } from "../ui/Icon";

// Say a fix instead of typing it (K6): the same recorder as Prepare, so Tanglish comes back in English
// letters. When the recording ends, its words go to `onText`. On a keyboard, holding Space does the same,
// as on Prepare; Space inside a text box or on a button still types or presses. A recording keeps going on
// another page or tab; its words come back here, to this talk's change, whenever it stops.
export function VoiceInput({ onText, disabled, big = false }: { onText: (text: string) => void; disabled: boolean; big?: boolean }): React.ReactElement | null {
  const { id: talkId = "" } = useParams();
  const recorder = useRecorder();
  const recording = recorder.status === "recording" || recorder.status === "paused";
  const startFix = () => void useRecorder.getState().start({ kind: "fix", talkId });
  useHoldSpace(recorder.supported && !disabled,
    () => { if (!recorderActive(useRecorder.getState())) startFix(); },
    () => { if (useRecorder.getState().status === "recording") useRecorder.getState().stop(); });

  useEffect(() => {
    if (!recorderBusy(useRecorder.getState())) recorder.reset();
    let live = true;
    void api.getHealth().then((h) => { if (live) recorder.setGroqAvailable(h.stt.groqConfigured); }).catch(() => recorder.setGroqAvailable(false));
    return () => { live = false; };
  }, []);

  // Only this talk's change takes the words: a brief or an answer spoken on Prepare isn't a change.
  useEffect(() => {
    const t = recorder.target;
    if (recorder.status !== "stopped" || t?.kind !== "fix" || t.talkId !== talkId) return;
    if (recorder.transcript.trim()) onText(recorder.transcript.trim());
    if (recorder.error) recorder.consume(); else recorder.reset();
  }, [recorder.status, recorder.target]);

  if (!recorder.supported) return null;
  if (recorder.status === "transcribing") {
    return <span className="row muted" style={{ gap: 6, flex: "none", fontSize: 13 }}><span className="spin" /> Writing it down…</span>;
  }
  if (big) {
    const label = recording ? `Stop, ${fmt(recorder.elapsedMs / 1000)} recorded` : "Say the change";
    return (
      <button type="button" className={`dock-mic${recording ? " on" : ""}`} aria-label={label} disabled={disabled}
          onClick={recording ? recorder.stop : startFix}>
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
    <button type="button" className="mic sm" aria-label="Say the change" title="Say the change, in any language. Or hold Space and talk." disabled={disabled} onClick={startFix}>
      <Icon name="mic" size="sm" />
    </button>
  );
}
