// Which engine turns speech into words on the stage (REHEARSAL.md §4).
// With a Deepgram key: "hybrid" (the browser's quick recogniser on the stage, the run recorded for
// Deepgram's careful pass) where the browser can listen, except on Android, where the recogniser and
// a second mic stream clash; there, Deepgram's live streaming. Without a key: the browser's own.
// ?stt=hybrid, ?stt=deepgram, ?stt=groq or ?stt=browser forces one (Groq is kept for comparison only).
import { useEffect, useState } from "react";
import { api } from "../api/client";
import { isListenSupported } from "./speech";
import type { Engine } from "./useListen";

let deepgramReady: Promise<boolean> | null = null;
const canRecord = (): boolean => typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
const FORCED: readonly string[] = ["browser", "hybrid", "deepgram", "groq"] satisfies Engine[];
const isAndroid = (): boolean => /Android/i.test(navigator.userAgent);

function deepgramConfigured(): Promise<boolean> {
  deepgramReady ??= api.getHealth().then((h) => h.stt.deepgramConfigured === true, () => false);
  return deepgramReady;
}

export function useEngine(forced: string | null): [Engine, (engine: Engine) => void] {
  const [engine, setEngine] = useState<Engine>(forced !== null && FORCED.includes(forced) ? (forced as Engine) : "browser");
  useEffect(() => {
    if ((forced !== null && FORCED.includes(forced)) || !canRecord()) return;
    let live = true;
    void deepgramConfigured().then((ok) => { if (live && ok) setEngine(isListenSupported() && !isAndroid() ? "hybrid" : "deepgram"); });
    return () => { live = false; };
  }, [forced]);
  return [engine, setEngine];
}
