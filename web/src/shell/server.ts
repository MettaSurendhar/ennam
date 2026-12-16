import { create } from "zustand";
import { api } from "../api/client";
import { ALWAYS_ON } from "../api/base";

// The always-on front page loads at once, but its server may be asleep and take about a minute to start.
const SLOW_MS = 3000;
const RETRY_MS = 5000;

export const useServer = create<{ awake: boolean; slow: boolean }>(() => ({ awake: !ALWAYS_ON, slow: false }));

/** Wakes the server and waits until it answers. Does nothing when the app and the server are one. */
export async function wakeServer(): Promise<void> {
  if (useServer.getState().awake) return;
  const slow = window.setTimeout(() => useServer.setState({ slow: true }), SLOW_MS);
  while (!useServer.getState().awake) {
    try {
      await api.getHealth();
      useServer.setState({ awake: true });
    } catch {
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
  window.clearTimeout(slow);
  useServer.setState({ slow: false });
}
