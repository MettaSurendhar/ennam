import type { Session, SessionDetail } from "./types";

export class ApiClientError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

function clientId(): string {
  const key = "ennam-client-id";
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
  listSessions: () => request<Session[]>("/api/sessions"),
  createSession: (title: string) =>
    request<Session>("/api/sessions", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  getSession: (id: string) => request<SessionDetail>(`/api/sessions/${id}`),
  renameSession: (id: string, title: string) =>
    request<Session>(`/api/sessions/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),
  setTargetSeconds: (id: string, targetSeconds: number) =>
    request<Session>(`/api/sessions/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ target_seconds: targetSeconds }),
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
  generateTalk: (sessionId: string, input: { transcript: string; target_seconds?: number }) =>
    request<{ version: unknown; flow: unknown; message: unknown }>(`/api/sessions/${sessionId}/generate`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  saveRehearsal: (sessionId: string, input: {
    version_id: string;
    wpm: number;
    duration_ms: number;
    target_ms: number | null;
    per_segment: { segment_id: string; ms: number }[];
  }) => request<unknown>(`/api/sessions/${sessionId}/rehearsals`, {
    method: "POST",
    body: JSON.stringify(input),
  }),
  assetUrl: (id: string) => {
    const idForRequest = localStorage.getItem("ennam-client-id") ?? clientId();
    return `/api/assets/${id}/file?client=${encodeURIComponent(idForRequest)}`;
  },
};
