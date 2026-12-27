import { create } from "zustand";
import { api, type OwnPart } from "../api/client";
import { keeper } from "../keep/keep";
import type { Session, SessionDetail } from "../api/types";

type SessionState = {
  sessions: Session[];
  active: SessionDetail | null;
  loading: boolean;
  error: string | null;
  status: string;
  loadSessions: () => Promise<void>;
  openSession: (id: string) => Promise<void>;
  createSession: () => Promise<Session>;
  /** "Paste my script": a talk made of your own words. */
  createFromScript: (text: string, title: string) => Promise<Session>;
  /** "Your talk": a talk made of your own named parts. */
  createFromParts: (parts: OwnPart[], title: string) => Promise<Session>;
  renameSession: (id: string, title: string) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  duplicateSession: (id: string) => Promise<Session>;
  clearStatus: () => void;
};

export const useSessions = create<SessionState>((set, get) => ({
  sessions: [],
  active: null,
  loading: false,
  error: null,
  status: "",

  loadSessions: async () => {
    set({ loading: true, error: null });
    try {
      const { talks, givenBack } = await keeper.list(api.listSessions);
      set({ sessions: talks, loading: false, ...(givenBack ? { status: "Your saved talks are back." } : {}) });
    } catch (error) {
      set({ loading: false, error: error instanceof Error ? error.message : "Could not load talks." });
    }
  },

  openSession: async (id) => {
    set({ loading: true, error: null });
    try {
      set({ active: await api.getSession(id), loading: false });
    } catch (error) {
      set({ loading: false, error: error instanceof Error ? error.message : "Could not open talk." });
    }
  },

  createSession: async () => {
    const session = await api.createSession("Untitled talk");
    await get().loadSessions();
    set({ status: "Talk created" });
    return session;
  },

  createFromScript: async (text, title) => {
    const session = await api.createFromScript(text, title);
    await get().loadSessions();
    return session;
  },

  createFromParts: async (parts, title) => {
    const session = await api.createFromParts(parts, title);
    await get().loadSessions();
    return session;
  },

  renameSession: async (id, title) => {
    await api.renameSession(id, title);
    await get().loadSessions();
    if (get().active?.session.id === id) await get().openSession(id);
    set({ status: "Talk renamed" });
  },

  deleteSession: async (id) => {
    await api.deleteSession(id);
    if (get().active?.session.id === id) set({ active: null });
    await get().loadSessions();
    set({ status: "Talk deleted" });
  },

  duplicateSession: async (id) => {
    const session = await api.duplicateSession(id);
    await get().loadSessions();
    set({ status: "Demo copied to edit" });
    return session;
  },

  clearStatus: () => set({ status: "" }),
}));
