// Keeps your talks safe in this browser. On a free host the server can lose its disk when it sleeps; each talk you
// open or change is copied here, and given back when the server doesn't have it. The server remembers which talks
// were deleted (perhaps on your other device), and refuses those.
import { api, ApiClientError, clientId, talkHooks } from "../api/client";
import { browserStore, type Copy, type CopyStore } from "./store";

const COPY_AFTER_MS = 1200;

type Server = {
  backup: (id: string) => Promise<{ talk: unknown }>;
  /** False when it's already there. Throws "DELETED" for a deleted talk. */
  restore: (talk: unknown) => Promise<{ restored: boolean }>;
};

export function createKeeper(store: CopyStore, server: Server, client: () => string, copyAfterMs = COPY_AFTER_MS) {
  const waiting = new Map<string, ReturnType<typeof setTimeout>>();

  const copy = async (id: string): Promise<void> => {
    try {
      const { talk } = await server.backup(id);
      await store.put({ id, client: client(), talk });
    } catch { /* The next change copies it. */ }
  };

  const giveBack = async (kept: Copy): Promise<"given" | "here" | "not given"> => {
    try {
      return (await server.restore(kept.talk)).restored ? "given" : "here";
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "DELETED") await store.remove(kept.id);
      return "not given";
    }
  };

  return {
    changed: (id: string): void => {
      clearTimeout(waiting.get(id));
      waiting.set(id, setTimeout(() => { waiting.delete(id); void copy(id); }, copyAfterMs));
    },
    deleted: async (id: string): Promise<void> => {
      clearTimeout(waiting.get(id));
      waiting.delete(id);
      await store.remove(id);
    },
    /** The server doesn't know this talk: true once it's there again. */
    missing: async (id: string): Promise<boolean> => {
      const kept = await store.get(id);
      return kept?.client === client() && await giveBack(kept) !== "not given";
    },
    /** The server's talks, with the ones it has lost given back first. */
    list: async <T extends { id: string }>(ask: () => Promise<T[]>): Promise<{ talks: T[]; givenBack: number }> => {
      const copies = await store.all(client());
      const talks = await ask();
      const here = new Set(talks.map((t) => t.id));
      const lost = copies.filter((c) => !here.has(c.id));
      if (!lost.length) return { talks, givenBack: 0 };
      let givenBack = 0;
      for (const kept of lost) if (await giveBack(kept) === "given") givenBack += 1;
      return { talks: givenBack ? await ask() : talks, givenBack };
    },
  };
}

export const keeper = createKeeper(browserStore, {
  backup: api.getBackup,
  restore: api.restoreTalk,
}, clientId);

/** "Watch the demo"'s talk isn't yours to keep. */
const notKept = new Set<string>();
export const dontKeep = (id: string): void => { notKept.add(id); };

talkHooks.changed = (id) => { if (!notKept.has(id)) keeper.changed(id); };
talkHooks.deleted = keeper.deleted;
talkHooks.missing = keeper.missing;
