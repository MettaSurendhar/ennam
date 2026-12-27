import type { TalkProfile } from "../lib/profile";
import type { SavedReport } from "../rehearse/savedReport";
import type { RehearsalMetricsV2 } from "../rehearse/types";
import { apiUrl } from "./base";
import type { DailyUse, DraftChecks, Flow, Material, Session, SessionDetail, UnderstandResult, UsageLog, UsageTotals } from "./types";

/** A part of a talk on "Your talk": its name and its words. */
export type OwnPart = { title: string; text: string };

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

/** Set by keep/keep.ts: the copies of your talks kept in this browser. */
type TalkHooks = {
  /** A talk was opened or changed: copy it soon. */
  changed: (id: string) => void;
  /** The speaker deleted a talk: its copy goes too. */
  deleted: (id: string) => Promise<void>;
  /** The server doesn't know a talk: true once it's been given back from its copy. */
  missing: (id: string) => Promise<boolean>;
};
export const talkHooks: TalkHooks = { changed: () => undefined, deleted: async () => undefined, missing: async () => false };

const NO_ANSWER = "Ennam's server didn't answer. It may be waking up: try again in a minute.";
const TALK_PATH = /^\/api\/sessions\/([0-9a-f-]{36})(?:\/|$)/;

async function failure(response: Response, fallback: string): Promise<ApiClientError> {
  try {
    const body = await response.json() as { error?: { code?: string; message?: string } };
    return new ApiClientError(body.error?.code ?? "INTERNAL", body.error?.message ?? fallback);
  } catch {
    // Not from Ennam: the host's own page while the server starts.
    return new ApiClientError("NO_ANSWER", NO_ANSWER);
  }
}

/**
 * One call to the server, with this browser's key. If the server has lost the talk it's about, the talk is given
 * back from this browser's copy and the call is made once more.
 */
async function send(path: string, init: RequestInit = {}, fallback = "Something went wrong.", heal = true): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("X-Client-Id", clientId());
  let response: Response;
  try {
    response = await fetch(apiUrl(path), { ...init, headers });
  } catch {
    throw new ApiClientError("NO_ANSWER", NO_ANSWER);
  }
  const talkId = TALK_PATH.exec(path)?.[1];
  if (!response.ok) {
    const error = await failure(response, fallback);
    if (heal && talkId && error.code === "NOT_FOUND" && await talkHooks.missing(talkId)) return send(path, init, fallback, false);
    throw error;
  }
  if (heal && talkId && init.method !== "DELETE") talkHooks.changed(talkId);
  return response;
}

async function request<T>(path: string, options: RequestInit = {}, heal = true): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await send(path, { ...options, headers }, undefined, heal);
  return response.status === 204 ? undefined as T : await response.json() as T;
}

export const api = {
  getHealth: () => request<{
    ok: boolean;
    llm: { configured: boolean; fallbackConfigured?: boolean };
    stt: { groqConfigured: boolean; deepgramConfigured?: boolean };
    tts?: { geminiConfigured: boolean };
    /** The address people should use instead of this one, if there is one. */
    front_page?: string | null;
  }>("/api/health"),
  transcribeAudio: async (audio: Blob, language: "auto" | "ta" | "en" | "ta-Latn" | "hi-Latn"): Promise<{ text: string }> => {
    const form = new FormData();
    const extension = audio.type.includes("ogg") ? "ogg" : audio.type.includes("mp4") ? "m4a" : "webm";
    form.append("audio", audio, `recording.${extension}`);
    form.append("language", language);
    return await (await send("/api/stt/groq", { method: "POST", body: form }, "Transcription failed.")).json() as { text: string };
  },
  // A short rehearsal clip (Groq trial). The must-say terms help Whisper spell them.
  transcribeClip: async (wav: Blob, terms: string): Promise<{ text: string }> => {
    const form = new FormData();
    form.append("audio", wav, "clip.wav");
    if (terms) form.append("terms", terms);
    return await (await send("/api/stt/groq/rehearse", { method: "POST", body: form }, "Transcription failed.")).json() as { text: string };
  },
  /** The careful pass after a run: the whole recording, once, to Deepgram through our server. Nothing is kept. */
  transcribeRun: async (wav: Blob, terms: string[]): Promise<{ words: { word: string; startMs: number; endMs: number }[] }> => {
    const form = new FormData();
    form.append("audio", wav, "run.wav");
    form.append("terms", JSON.stringify(terms));
    return await (await send("/api/stt/deepgram/transcribe", { method: "POST", body: form }, "Scoring failed.")).json() as { words: { word: string; startMs: number; endMs: number }[] };
  },
  /** One line read by Gemini TTS, as a WAV. Only the line's text is sent. `use` picks that use's own Gemini keys;
   *  keyName says which list and number read it ("model 1", "shared 2"), for ?debug=1. Never the key. */
  modelLine: async (text: string, slow: string[], use: VoiceUse): Promise<{ audio: Blob; keyName: string | null }> => {
    const response = await send("/api/tts/line", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, slow, use }) }, "The model voice failed.");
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
  /** "Paste my script": a talk made of your own words, with no AI. */
  createFromScript: (text: string, title: string) =>
    request<Session>("/api/sessions/script", { method: "POST", body: JSON.stringify({ text, ...(title ? { title } : {}) }) }),
  /** "Your talk": a talk made of your own parts, named as you named them, with no AI. */
  createFromParts: (parts: OwnPart[], title: string) =>
    request<Session>("/api/sessions/script", { method: "POST", body: JSON.stringify({ parts, ...(title ? { title } : {}) }) }),
  /** A pasted script split into parts to edit. Nothing is kept. */
  splitScript: (text: string) =>
    request<{ parts: OwnPart[] }>("/api/sessions/script/split", { method: "POST", body: JSON.stringify({ text }) }),
  /** "Still here", for the usage log: seconds in use since the last time. Never anything said or written. */
  visit: (beat: { active_secs: number; timezone: string | null; device: "phone" | "computer" }, leaving: boolean) =>
    request<void>("/api/visits", { method: "POST", body: JSON.stringify(beat), keepalive: leaving }),
  /** Home's numbers; null until enough people have used Ennam. */
  getTotals: () => request<{ totals: UsageTotals | null }>("/api/visits/totals"),
  getUsageLog: (key: string) => request<UsageLog>("/api/visits/log", { headers: { "X-Usage-Key": key } }),
  leaveThisBrowserOut: (key: string) => request<void>("/api/visits/leave-out", { method: "POST", headers: { "X-Usage-Key": key } }),
  /** What's left of today's free AI drafts and changes; null where there's no limit. */
  getUsage: () => request<DailyUse>("/api/usage"),
  /** A talk's copy, to keep in this browser (keep/keep.ts). */
  getBackup: (id: string) => request<{ talk: unknown }>(`/api/sessions/${id}/backup`, {}, false),
  restoreTalk: (talk: unknown) => request<{ restored: boolean }>("/api/sessions/restore", { method: "POST", body: JSON.stringify(talk) }, false),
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
    return await (await send(`/api/sessions/${sessionId}/assets`, { method: "POST", body: form }, "Upload failed.")).json() as unknown[];
  },
  /** PDF, Markdown and text are read in the browser and sent as text. */
  addMaterialText: (sessionId: string, input: { name: string; kind: "pdf" | "md" | "txt"; text: string }) =>
    request<{ material: Material }>(`/api/sessions/${sessionId}/materials`, { method: "POST", body: JSON.stringify(input) }),
  /** PPTX, DOCX and images are read on the server. */
  uploadMaterial: async (sessionId: string, file: File): Promise<{ material: Material }> => {
    const form = new FormData();
    form.append("file", file);
    return await (await send(`/api/sessions/${sessionId}/materials`, { method: "POST", body: form }, "Upload failed.")).json() as { material: Material };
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
  deleteSession: async (id: string): Promise<void> => {
    await request<void>(`/api/sessions/${id}`, { method: "DELETE" });
    await talkHooks.deleted(id);
  },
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
    return apiUrl(`/api/assets/${id}/file?client=${encodeURIComponent(idForRequest)}`);
  },
};
