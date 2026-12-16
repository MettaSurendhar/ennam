import { create } from "zustand";
import { api } from "../api/client";
import type { DailyUse } from "../api/types";

/** What's left of today's free AI (the open beta). Unknown, or no limit: both null, and the app says nothing. */
export const useUsage = create<DailyUse & { load: () => Promise<void> }>((set) => ({
  drafts: null,
  changes: null,
  load: async () => {
    try { set(await api.getUsage()); } catch { /* The server still says when the limit is reached. */ }
  },
}));
