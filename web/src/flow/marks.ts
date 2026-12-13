import { api } from "../api/client";
import type { Flow } from "../api/types";
import { useSessions } from "../store/useSessions";

// Practise the flow: a part with no marks (a hand edit) gets them before the Flow shows it. The server adds them in
// code, never changing a word (server/src/lib/autoMarks.ts), as one version that Undo can take back.

const MARKS = /\*[^*~]+\*|~[^*~]+~|(^|\s)\/\/?(\s|$)/;
export const hasMarks = (text: string): boolean => MARKS.test(text);
export const needsMarks = (flow: Flow): boolean => flow.segments.some((s) => !hasMarks(s.text));

/** Marks any unmarked part of your own talk, then shows the marked talk. A sample, or a failure, leaves the talk as it is. */
export async function ensureMarks(talkId: string, flow: Flow, readOnly: boolean): Promise<void> {
  if (readOnly || !needsMarks(flow)) return;
  try {
    const { marked } = await api.markParts(talkId);
    if (!marked.length) return;
    const detail = await api.getSession(talkId);
    if (useSessions.getState().active?.session.id !== talkId) return;
    const which = marked.length === 1 ? `part ${marked[0]}` : `${marked.length} parts`;
    useSessions.setState({ active: detail, status: `Ennam added marks to ${which}, the way to say it.` });
  } catch {
    // The Flow still opens: unmarked parts read as plain text.
  }
}
