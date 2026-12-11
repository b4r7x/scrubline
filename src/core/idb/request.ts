// One request in its own transaction; the database is opened for it (created with its one store the first time) and closed after.
async function request<T>(
  database: string,
  store: string,
  mode: IDBTransactionMode,
  call: (objectStore: IDBObjectStore) => IDBRequest,
): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(database, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(store);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(store, mode);
      const result = call(transaction.objectStore(store));
      transaction.oncomplete = () => resolve(result.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

type Entry<T> = { version: string; value: T };

// One entry per key, so a new version of a stream replaces the old one instead of piling up.
// Storage can be blocked or full, and then a read misses and a write is dropped.
export async function read<T>(database: string, store: string, key: string, version: string): Promise<T | undefined> {
  const entry = await request<Entry<T> | undefined>(database, store, 'readonly', (objectStore) => objectStore.get(key)).catch(() => undefined);
  return entry?.version === version ? entry.value : undefined;
}

export async function write<T>(database: string, store: string, key: string, version: string, value: T): Promise<void> {
  await request(database, store, 'readwrite', (objectStore) => objectStore.put({ version, value } satisfies Entry<T>, key)).catch(() => {});
}
