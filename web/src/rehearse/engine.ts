// Which engine turns speech into words on the stage (REHEARSAL.md §4).
// Deepgram when the server has a Deepgram key, else the browser's own.
// ?stt=deepgram, ?stt=groq or ?stt=browser forces one (Groq is kept for comparison only).
import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Engine } from "./useListen";

let deepgramReady: Promise<boolean> | null = null;
const canRecord = (): boolean => typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
const FORCED: readonly string[] = ["browser", "deepgram", "groq"] satisfies Engine[];

function deepgramConfigured(): Promise<boolean> {
  deepgramReady ??= api.getHealth().then((h) => h.stt.deepgramConfigured === true, () => false);
  return deepgramReady;
}

export function useEngine(forced: string | null): [Engine, (engine: Engine) => void] {
  const [engine, setEngine] = useState<Engine>(forced !== null && FORCED.includes(forced) ? (forced as Engine) : "browser");
  useEffect(() => {
    if ((forced !== null && FORCED.includes(forced)) || !canRecord()) return;
    let live = true;
    void deepgramConfigured().then((ok) => { if (live && ok) setEngine("deepgram"); });
    return () => { live = false; };
  }, [forced]);
  return [engine, setEngine];
}
