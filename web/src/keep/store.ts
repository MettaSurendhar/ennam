// Your talks' copies, in this browser's own database (IndexedDB: a talk with its reports is too big for
// localStorage). If the browser has none (a private window), nothing is kept and nothing breaks.

export type Copy = { id: string; client: string; /** The server database it was copied from. */ db: string; talk: unknown };
export type CopyStore = {
  all: (client: string) => Promise<Copy[]>;
  get: (id: string) => Promise<Copy | undefined>;
  put: (copy: Copy) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

const STORE = "talks";
let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const asked = indexedDB.open("ennam", 1);
    asked.onupgradeneeded = () => { asked.result.createObjectStore(STORE, { keyPath: "id" }); };
    asked.onsuccess = () => resolve(asked.result);
    asked.onerror = () => reject(asked.error);
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<T>, otherwise: T): Promise<T> {
  try {
    const transaction = (await open()).transaction(STORE, mode);
    const request = ask(transaction.objectStore(STORE));
    return await new Promise<T>((resolve, reject) => {
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch {
    return otherwise;
  }
}

export const browserStore: CopyStore = {
  all: async (client) => (await run<Copy[]>("readonly", (s) => s.getAll() as IDBRequest<Copy[]>, [])).filter((c) => c.client === client),
  get: (id) => run<Copy | undefined>("readonly", (s) => s.get(id) as IDBRequest<Copy | undefined>, undefined),
  put: async (copy) => { await run<IDBValidKey>("readwrite", (s) => s.put(copy), ""); },
  remove: async (id) => { await run<undefined>("readwrite", (s) => s.delete(id), undefined); },
};
