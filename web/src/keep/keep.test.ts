import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Copy, CopyStore } from "./store";

vi.stubGlobal("localStorage", { getItem: () => "me", setItem: () => undefined });
const { createKeeper } = await import("./keep");

// The server is a database id and the talks it holds.
let database: string;
let held: Map<string, unknown>;
let copies: Map<string, Copy>;
let who: string;
const store: CopyStore = {
  all: async (client) => [...copies.values()].filter((c) => c.client === client),
  get: async (id) => copies.get(id),
  put: async (copy) => { copies.set(copy.id, copy); },
  remove: async (id) => { copies.delete(id); },
};
const keeper = createKeeper(store, {
  backup: async (id) => { if (!held.has(id)) throw new Error("404"); return { db: database, talk: { id, words: held.get(id) } }; },
  restore: async (talk) => {
    const { id, words } = talk as { id: string; words: unknown };
    if (held.has(id)) return { restored: false };
    held.set(id, words);
    return { restored: true };
  },
  database: async () => database,
}, () => who, 1);
const copied = (id: string): Promise<void> => { keeper.changed(id); return new Promise((resolve) => setTimeout(resolve, 20)); };
const list = (): Promise<{ talks: { id: string }[]; givenBack: number }> => keeper.list(async () => [...held.keys()].map((id) => ({ id })));
const wipe = (): void => { database = `${database}+`; held = new Map(); };

beforeEach(() => { database = "db1"; held = new Map([["a", "my talk"]]); copies = new Map(); who = "me"; });

describe("keeping talks safe in the browser", () => {
  it("gives back a talk the server lost, again and again", async () => {
    await copied("a");
    for (let i = 0; i < 2; i += 1) {
      wipe();
      expect(await list()).toEqual({ talks: [{ id: "a" }], givenBack: 1 });
      expect(held.get("a")).toBe("my talk");
    }
  });

  it("leaves a talk deleted on another device deleted, and forgets its copy", async () => {
    await copied("a");
    held.delete("a");
    expect((await list()).givenBack).toBe(0);
    expect(held.has("a")).toBe(false);
    expect(copies.has("a")).toBe(false);
  });

  it("doesn't bring back a talk you deleted here, even after the server is wiped", async () => {
    await copied("a");
    await keeper.deleted("a");
    wipe();
    expect((await list()).givenBack).toBe(0);
  });

  it("gives a talk back in the middle of using it", async () => {
    await copied("a");
    wipe();
    expect(await keeper.missing("a")).toBe(true);
    expect(await keeper.missing("unknown")).toBe(false);
  });

  it("two calls that miss the same talk at once both go on", async () => {
    await copied("a");
    wipe();
    expect(await Promise.all([keeper.missing("a"), keeper.missing("a")])).toEqual([true, true]);
  });

  it("two lists at once give it back once and keep the copy for next time", async () => {
    await copied("a");
    wipe();
    const both = await Promise.all([list(), list()]);
    expect(both[0].givenBack + both[1].givenBack).toBe(1);
    expect(copies.get("a")?.db).toBe(database);
  });

  it("keeps the copy of a talk made while the list was on its way", async () => {
    held.clear();
    await keeper.list(async () => {
      const before = [...held.keys()].map((id) => ({ id }));
      held.set("new", "words");
      await copied("new");
      return before;
    });
    expect(copies.has("new")).toBe(true);
  });

  it("only gives back talks made with this browser's key", async () => {
    await copied("a");
    wipe();
    who = "my other device's key";
    expect((await list()).givenBack).toBe(0);
    expect(await keeper.missing("a")).toBe(false);
  });
});
