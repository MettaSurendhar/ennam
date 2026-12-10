import { useEffect } from "react";
import { createHoldToTalk } from "./holdToTalk";
import { api } from "../api/client";
import { useRecorder } from "../store/useRecorder";
import { fmt } from "../talk/model";
import { Icon } from "../ui/Icon";

// Say a fix instead of typing it (K6): the same recorder as Prepare, so Tanglish comes back in English
// letters. When the recording ends, its words go to `onText`. On a keyboard, holding left Shift does the same.
function useHoldToTalk(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const hold = createHoldToTalk({
      start: () => { if (useRecorder.getState().status === "idle") void useRecorder.getState().start(); },
      stop: () => { if (useRecorder.getState().status === "recording") useRecorder.getState().stop(); },
    });
    const down = (e: KeyboardEvent) => hold.keyDown(e);
    const up = (e: KeyboardEvent) => hold.keyUp(e);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", hold.cancel);
    return () => {
      hold.cancel();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", hold.cancel);
    };
  }, [enabled]);
}

export function VoiceInput({ onText, disabled }: { onText: (text: string) => void; disabled: boolean }): React.ReactElement | null {
  const recorder = useRecorder();
  const recording = recorder.status === "recording" || recorder.status === "paused";
  useHoldToTalk(recorder.supported && !disabled);

  useEffect(() => {
    recorder.reset();
    let live = true;
    void api.getHealth().then((h) => { if (live) recorder.setGroqAvailable(h.stt.groqConfigured); }).catch(() => recorder.setGroqAvailable(false));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (recorder.status !== "stopped") return;
    if (recorder.transcript.trim()) onText(recorder.transcript.trim());
    if (!recorder.error) recorder.reset();
  }, [recorder.status]);

  if (!recorder.supported) return null;
  if (recorder.status === "transcribing") {
    return <span className="row muted" style={{ gap: 6, flex: "none", fontSize: 13 }}><span className="spin" /> Writing it down…</span>;
  }
  return recording ? (
    <button type="button" className="mic sm on" aria-label={`Stop, ${fmt(recorder.elapsedMs / 1000)} recorded`} title="Stop and use what I said" onClick={recorder.stop}>
      <Icon name="stop" size="sm" />
    </button>
  ) : (
    <button type="button" className="mic sm" aria-label="Say the change" title="Say the change, in any language. Or hold left Shift and talk." disabled={disabled} onClick={() => void recorder.start()}>
      <Icon name="mic" size="sm" />
    </button>
  );
}
