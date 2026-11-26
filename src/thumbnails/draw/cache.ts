import { request } from '../../core/idb/request';

type Entry = { version: string; image: Blob };

// One entry per key, so a new version of a stream replaces the old one instead of piling up.
export async function readStrip(key: string, version: string): Promise<Blob | undefined> {
  const entry = await request<Entry | undefined>('scrubline-strips', 'strips', 'readonly', (store) => store.get(key));
  return entry?.version === version ? entry.image : undefined;
}

export async function writeStrip(key: string, version: string, image: Blob): Promise<void> {
  await request('scrubline-strips', 'strips', 'readwrite', (store) => store.put({ version, image } satisfies Entry, key));
}
