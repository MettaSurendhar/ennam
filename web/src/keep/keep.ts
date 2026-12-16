// Keeps your talks safe in this browser. On a free host the server can lose its disk when it sleeps; each talk you
// open or change is copied here, and given back when the server has lost it. The server's database has an id, so a
// talk that's missing from the same database was deleted (perhaps on your other device) and stays deleted.
import { api, clientId, talkHooks } from "../api/client";
import { browserStore, type Copy, type CopyStore } from "./store";

const COPY_AFTER_MS = 1200;

type Server = {
  backup: (id: string) => Promise<{ db: string; talk: unknown }>;
  restore: (talk: unknown) => Promise<{ restored: boolean }>;
  database: () => Promise<string | undefined>;
};

export function createKeeper(store: CopyStore, server: Server, client: () => string, copyAfterMs = COPY_AFTER_MS) {
  const waiting = new Map<string, ReturnType<typeof setTimeout>>();

  const copy = async (id: string): Promise<void> => {
    try {
      const { db, talk } = await server.backup(id);
      await store.put({ id, client: client(), db, talk });
    } catch { /* The next change copies it. */ }
  };

  /**
   * Gives one talk back, unless the server it came from is the one that says it's gone. `kept` is the copy as it was
   * before the server was asked, so two calls doing this at once can't take each other's work for a deletion.
   */
  const giveBack = async (kept: Copy, database: string | undefined): Promise<"given" | "here" | "gone"> => {
    if (!database) return "gone";
    if (kept.db === database) { await store.remove(kept.id); return "gone"; }
    try {
      const { restored } = await server.restore(kept.talk);
      await store.put({ ...kept, db: database });
      return restored ? "given" : "here";
    } catch {
      return "gone";
    }
  };
  const currentDatabase = (): Promise<string | undefined> => server.database().catch(() => undefined);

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
      return kept?.client === client() && await giveBack(kept, await currentDatabase()) !== "gone";
    },
    /** The server's talks, with the ones it has lost given back first. */
    list: async <T extends { id: string }>(ask: () => Promise<T[]>): Promise<{ talks: T[]; givenBack: number }> => {
      const copies = await store.all(client());
      const talks = await ask();
      const here = new Set(talks.map((t) => t.id));
      const lost = copies.filter((c) => !here.has(c.id));
      if (!lost.length) return { talks, givenBack: 0 };
      const database = await currentDatabase();
      let givenBack = 0;
      for (const kept of lost) if (await giveBack(kept, database) === "given") givenBack += 1;
      return { talks: givenBack ? await ask() : talks, givenBack };
    },
  };
}

export const keeper = createKeeper(browserStore, {
  backup: api.getBackup,
  restore: api.restoreTalk,
  database: async () => (await api.getHealth()).db,
}, clientId);

/** "Watch the demo"'s talk isn't yours to keep. */
const notKept = new Set<string>();
export const dontKeep = (id: string): void => { notKept.add(id); };

talkHooks.changed = (id) => { if (!notKept.has(id)) keeper.changed(id); };
talkHooks.deleted = keeper.deleted;
talkHooks.missing = keeper.missing;
