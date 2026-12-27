import { useEffect, useRef, useState } from "react";
import { createListener, isListenSupported, type ListenError, type Listener } from "../rehearse/speech";
import { toast } from "../ui/toasts";

// Saying a part on "Your talk": the browser's own recogniser, in English, writes into the part's box after what's
// already there. One part at a time. Ennam keeps only what ends up in the box, as if typed.

const MESSAGES: Record<ListenError, string> = {
  blocked: "The microphone is blocked. Allow it in the address bar, or type instead.",
  "no-mic": "No microphone found. Plug one in, or type instead.",
  network: "Saying a part needs the internet. Type it for now.",
  unsupported: "This browser can't listen. Use Chrome or Edge, or type instead.",
  other: "Listening stopped. Try again, or type instead.",
};

const join = (a: string, b: string): string => [a.trimEnd(), b.trim()].filter(Boolean).join(" ");

export function usePartMic(onText: (index: number, text: string) => void): {
  supported: boolean;
  listening: number | null;
  toggle: (index: number, current: string) => void;
} {
  const [listening, setListening] = useState<number | null>(null);
  const listener = useRef<Listener | null>(null);
  const write = useRef(onText);
  write.current = onText;

  const stop = (): void => {
    void listener.current?.stop();
    listener.current = null;
    setListening(null);
  };
  useEffect(() => () => { void listener.current?.stop(); }, []);

  const toggle = (index: number, current: string): void => {
    const was = listening;
    stop();
    if (was === index) return;
    const before = current;
    const next = createListener({
      lang: "en-IN",
      onText: (text) => write.current(index, join(before, text)),
      onState: (state) => { if (state === "stopped" && listener.current === next) setListening(null); },
      onError: (kind) => {
        toast(MESSAGES[kind]);
        if (listener.current === next) { listener.current = null; setListening(null); }
      },
    });
    listener.current = next;
    setListening(index);
    next.start();
  };

  return { supported: isListenSupported(), listening, toggle };
}
