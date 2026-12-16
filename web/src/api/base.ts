// Where the API is. Empty: the same address as the app (`docker compose up`). The always-on front page is the
// same build served from a static host, with VITE_API_BASE pointing at the server (docs/ARCHITECTURE.md §10).
export const API_BASE: string = (import.meta.env.VITE_API_BASE ?? "").trim().replace(/\/$/, "");
/** This page is served apart from its server, which may be asleep. */
export const ALWAYS_ON = API_BASE !== "";
export const apiUrl = (path: string): string => `${API_BASE}${path}`;
