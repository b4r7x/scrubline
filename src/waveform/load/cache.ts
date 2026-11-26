import { request } from '../../core/idb/request';
import type { PeakBatch } from '../types';

type Entry = { version: string; peaks: PeakBatch };

// One entry per key, so a new version of a stream replaces the old one instead of piling up.
export async function readPeaks(key: string, version: string): Promise<PeakBatch | undefined> {
  const entry = await request<Entry | undefined>('scrubline', 'peaks', 'readonly', (store) => store.get(key));
  return entry?.version === version ? entry.peaks : undefined;
}

export async function writePeaks(key: string, version: string, peaks: PeakBatch): Promise<void> {
  await request('scrubline', 'peaks', 'readwrite', (store) => store.put({ version, peaks } satisfies Entry, key));
}
