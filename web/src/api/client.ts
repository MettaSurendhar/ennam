import type { TalkProfile } from "../lib/profile";
import type { SavedReport } from "../rehearse/savedReport";
import type { RehearsalMetricsV2 } from "../rehearse/types";
import type { DraftChecks, Flow, Material, Session, SessionDetail, UnderstandResult } from "./types";

/** What the model voice is for: the report's model line or missed words, the whole talk, or one part. */
export type VoiceUse = "model" | "missed" | "talk" | "part";


export class ApiClientError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

export const CLIENT_KEY = "ennam-client-id";

/** This browser's key to its talks (Ennam has no accounts): sent as X-Client-Id with every request. */
export function clientId(): string {
  const key = CLIENT_KEY;
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("X-Client-Id", clientId());
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, { ...options, headers });
  if (response.status === 204) return undefined as T;
  const body = await response.json();
  if (!response.ok) {
    throw new ApiClientError(body.error?.code ?? "INTERNAL", body.error?.message ?? "Something went wrong.");
  }
  return body as T;
}

export const api = {
  getHealth: () => request<{
    ok: boolean;
    llm: { configured: boolean; fallbackConfigured?: boolean };
    stt: { groqConfigured: boolean; deepgramConfigured?: boolean };
    tts?: { geminiConfigured: boolean };
  }>("/api/health"),
  transcribeAudio: async (audio: Blob, language: "auto" | "ta" | "en" | "ta-Latn" | "hi-Latn"): Promise<{ text: string }> => {
    const form = new FormData();
    const extension = audio.type.includes("ogg") ? "ogg" : audio.type.includes("mp4") ? "m4a" : "webm";
    form.append("audio", audio, `recording.${extension}`);
    form.append("language", language);
    const headers = new Headers();
    headers.set("X-Client-Id", clientId());
    const response = await fetch("/api/stt/groq", { method: "POST", headers, body: form });
    const body = await response.json();
    if (!response.ok) {
      throw new ApiClientError(body.error?.code ?? "INTERNAL", body.error?.message ?? "Transcription failed.");
    }
    return body as { text: string };
  },
  // A short rehearsal clip (Groq trial). The must-say terms help Whisper spell them.
  transcribeClip: async (wav: Blob, terms: string): Promise<{ text: string }> => {
    const form = new FormData();
    form.append("audio", wav, "clip.wav");
    if (terms) form.append("terms", terms);
    const headers = new Headers();
    headers.set("X-Client-Id", clientId());
    const response = await fetch("/api/stt/groq/rehearse", { method: "POST", headers, body: form });
    const body = await response.json();
    if (!response.ok) {
      throw new ApiClientError(body.error?.code ?? "INTERNAL", body.error?.message ?? "Transcription failed.");
    }
    return body as { text: string };
  },
  /** The careful pass after a run: the whole recording, once, to Deepgram through our server. Nothing is kept. */
  transcribeRun: async (wav: Blob, terms: string[]): Promise<{ words: { word: string; startMs: number; endMs: number }[] }> => {
    const form = new FormData();
    form.append("audio", wav, "run.wav");
    form.append("terms", JSON.stringify(terms));
    const headers = new Headers();
    headers.set("X-Client-Id", clientId());
    const response = await fetch("/api/stt/deepgram/transcribe", { method: "POST", headers, body: form });
    const body = await response.json();
    if (!response.ok) {
      throw new ApiClientError(body.error?.code ?? "INTERNAL", body.error?.message ?? "Scoring failed.");
    }
    return body as { words: { word: string; startMs: number; endMs: number }[] };
  },
  /** One line read by Gemini TTS, as a WAV. Only the line's text is sent. `use` picks that use's own Gemini keys;
   *  keyName says which list and number read it ("model 1", "shared 2"), for ?debug=1. Never the key. */
  modelLine: async (text: string, slow: string[], use: VoiceUse): Promise<{ audio: Blob; keyName: string | null }> => {
    const headers = new Headers({ "Content-Type": "application/json" });
    headers.set("X-Client-Id", clientId());
    const response = await fetch("/api/tts/line", { method: "POST", headers, body: JSON.stringify({ text, slow, use }) });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new ApiClientError(body.error?.code ?? "INTERNAL", body.error?.message ?? "The model voice failed.");
    }
    return { audio: await response.blob(), keyName: response.headers.get("X-Voice-Key") };
  },
  /** A short-lived token for one live Deepgram connection, and the server's listening settings. */
  deepgramToken: () =>
    request<{ token: string; expiresIn: number; listenUrl: string; model: string; language: string }>("/api/stt/deepgram/token", { method: "POST" }),
  listSessions: () => request<Session[]>("/api/sessions"),
  /** "Watch the demo": a fresh talk whose AI answers are replayed (server/src/demo/demoPlay.ts). */
  demoPlay: () => request<{ session: Session }>("/api/demo/play", { method: "POST" }),
  createSession: (title: string) =>
    request<Session>("/api/sessions", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  getSession: (id: string) => request<SessionDetail>(`/api/sessions/${id}`),
  /** A run on your own talk: numbers and script text only (REHEARSAL.md §9). */
  addRehearsal: (sessionId: string, metrics: RehearsalMetricsV2, versionId: string, targetMs: number | null, report: SavedReport) =>
    request<{ id: string }>(`/api/sessions/${sessionId}/rehearsals`, {
      method: "POST",
      body: JSON.stringify({ version_id: versionId, wpm: metrics.wpm ?? 0, duration_ms: metrics.duration_ms, target_ms: targetMs, per_segment: [], metrics, report }),
    }),
  /** A run's saved report (REHEARSAL.md §9.1). */
  getRunReport: (sessionId: string, rehearsalId: string) =>
    request<{ report: SavedReport }>(`/api/sessions/${sessionId}/rehearsals/${rehearsalId}/report`),
  renameSession: (id: string, title: string) =>
    request<Session>(`/api/sessions/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),
  uploadAssets: async (sessionId: string, files: File[]): Promise<unknown[]> => {
    const form = new FormData();
    for (const file of files) form.append("files", file);
    const headers = new Headers();
    headers.set("X-Client-Id", clientId());
    const response = await fetch(`/api/sessions/${sessionId}/assets`, { method: "POST", headers, body: form });
    const body = await response.json();
    if (!response.ok) throw new ApiClientError(body.error?.code ?? "INTERNAL", body.error?.message ?? "Upload failed.");
    return body as unknown[];
  },
  /** PDF, Markdown and text are read in the browser and sent as text. */
  addMaterialText: (sessionId: string, input: { name: string; kind: "pdf" | "md" | "txt"; text: string }) =>
    request<{ material: Material }>(`/api/sessions/${sessionId}/materials`, { method: "POST", body: JSON.stringify(input) }),
  /** PPTX, DOCX and images are read on the server. */
  uploadMaterial: async (sessionId: string, file: File): Promise<{ material: Material }> => {
    const form = new FormData();
    form.append("file", file);
    const headers = new Headers();
    headers.set("X-Client-Id", clientId());
    const response = await fetch(`/api/sessions/${sessionId}/materials`, { method: "POST", headers, body: form });
    const body = await response.json();
    if (!response.ok) throw new ApiClientError(body.error?.code ?? "INTERNAL", body.error?.message ?? "Upload failed.");
    return body as { material: Material };
  },
  deleteMaterial: (sessionId: string, materialId: string) =>
    request<void>(`/api/sessions/${sessionId}/materials/${materialId}`, { method: "DELETE" }),
  reorderAssets: (sessionId: string, rows: { id: string; position: number; label: string | null }[]) =>
    request<unknown[]>(`/api/sessions/${sessionId}/assets`, {
      method: "PATCH",
      body: JSON.stringify(rows),
    }),
  deleteAsset: (assetId: string) =>
    request<void>(`/api/assets/${assetId}`, { method: "DELETE" }),
  assignAsset: (sessionId: string, segmentId: string, assetId: string | null) =>
    request<unknown>(`/api/sessions/${sessionId}/segments/${segmentId}/asset`, {
      method: "PUT",
      body: JSON.stringify({ asset_id: assetId }),
    }),
  deleteSession: (id: string) =>
    request<void>(`/api/sessions/${id}`, { method: "DELETE" }),
  duplicateSession: (id: string) =>
    request<Session>(`/api/sessions/${id}/duplicate`, { method: "POST" }),
  addMessage: (sessionId: string, input: {
    role: "user";
    kind: "transcript" | "instruction";
    content: string;
    meta?: unknown;
  }) => request<unknown>(`/api/sessions/${sessionId}/messages`, {
    method: "POST",
    body: JSON.stringify(input),
  }),
  generateTalk: (sessionId: string, input: {
    transcript: string;
    target_seconds?: number;
    profile?: Partial<TalkProfile>;
    key_terms?: string[];
    answers?: { question: string; answer: string }[];
    language?: "ta" | "hi" | "en";
  }) =>
    request<{ version: unknown; flow: unknown; message: unknown; checks: DraftChecks }>(`/api/sessions/${sessionId}/generate`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  /** Ennam reads the saved brief and material (K2): profile, must-say terms, a title and up to 3 questions. */
  understand: (sessionId: string) =>
    request<UnderstandResult>(`/api/sessions/${sessionId}/understand`, { method: "POST" }),
  saveAnswers: (sessionId: string, answers: Record<string, string>, skipped: string[]) =>
    request<{ answers: Record<string, string>; skipped: string[] }>(`/api/sessions/${sessionId}/understanding/answers`, {
      method: "PUT",
      body: JSON.stringify({ answers, skipped }),
    }),
  reviseTalk: (sessionId: string, input: { instruction: string; segment_id?: string }) =>
    request<{ version: unknown; flow: unknown; message: unknown; summary: string; changed_segment_ids: string[] } | { ask: string }>(`/api/sessions/${sessionId}/revise`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  /** A hand edit of one part (K6): saved as a version made by the user, tagged "Edited by you". */
  editPart: (sessionId: string, segmentId: string, text: string) =>
    request<{ version: unknown; flow: unknown }>(`/api/sessions/${sessionId}/segments/${segmentId}`, {
      method: "PUT",
      body: JSON.stringify({ text }),
    }),
  /** "Looks good" on a flag (K6): removes it, as a version made by the user. */
  /** Practise the flow: parts with no marks get them (server/src/lib/autoMarks.ts). */
  markParts: (sessionId: string) =>
    request<{ version: unknown; flow: unknown; marked: number[] }>(`/api/sessions/${sessionId}/marks`, { method: "POST" }),
  dismissFlag: (sessionId: string, flag: { segment_id: string; note: string }) =>
    request<{ version: unknown; flow: unknown }>(`/api/sessions/${sessionId}/flags/dismiss`, {
      method: "POST",
      body: JSON.stringify(flag),
    }),
  /** Undo (K6): back one step from the version on screen, as a new version. */
  undo: (sessionId: string) => request<unknown>(`/api/sessions/${sessionId}/undo`, { method: "POST" }),
  listVersions: (sessionId: string) =>
    request<unknown[]>(`/api/sessions/${sessionId}/versions`),
  /** One version's talk, to look at before choosing it. */
  getVersion: (sessionId: string, version: number) =>
    request<{ version: number; label?: string | null; flow: Flow }>(`/api/sessions/${sessionId}/versions/${version}`),
  restoreVersion: (sessionId: string, version: number) =>
    request<unknown>(`/api/sessions/${sessionId}/versions/${version}/restore`, { method: "POST" }),
  assetUrl: (id: string) => {
    const idForRequest = localStorage.getItem("ennam-client-id") ?? clientId();
    return `/api/assets/${id}/file?client=${encodeURIComponent(idForRequest)}`;
  },
};
