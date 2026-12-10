// Which engine turns speech into words on the stage (REHEARSAL.md §4.1).
// Groq when the server has a Groq key, else the browser's own. ?stt=groq or ?stt=browser forces one.
import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Engine } from "./useListen";

let groqReady: Promise<boolean> | null = null;
const canRecord = (): boolean => typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

function groqConfigured(): Promise<boolean> {
  groqReady ??= api.getHealth().then((h) => h.stt.groqConfigured, () => false);
  return groqReady;
}

export function useEngine(forced: string | null): [Engine, (engine: Engine) => void] {
  const [engine, setEngine] = useState<Engine>(forced === "groq" ? "groq" : "browser");
  useEffect(() => {
    if (forced === "groq" || forced === "browser" || !canRecord()) return;
    let live = true;
    void groqConfigured().then((ok) => { if (live && ok) setEngine("groq"); });
    return () => { live = false; };
  }, [forced]);
  return [engine, setEngine];
}
