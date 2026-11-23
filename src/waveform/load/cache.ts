import type { PeakBatch } from '../types';

type Entry = { version: string; peaks: PeakBatch };

// One entry per key, so a new version of a stream replaces the old one instead of piling up.
export async function readPeaks(key: string, version: string): Promise<PeakBatch | undefined> {
  const entry = await request<Entry | undefined>('readonly', (store) => store.get(key));
  return entry?.version === version ? entry.peaks : undefined;
}

export async function writePeaks(key: string, version: string, peaks: PeakBatch): Promise<void> {
  await request('readwrite', (store) => store.put({ version, peaks } satisfies Entry, key));
}

async function request<T>(mode: IDBTransactionMode, call: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('scrubline', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('peaks');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction('peaks', mode);
      const result = call(transaction.objectStore('peaks'));
      transaction.oncomplete = () => resolve(result.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}
