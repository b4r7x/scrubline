import { openAudio } from '../../core/audio/decode';
import { read, write } from '../../core/idb/request';
import { computePeaks } from '../data/peaks';
import type { PeakBatch } from '../types';

export type Message = { duration: number } | PeakBatch | { done: true } | { error: unknown };

// What the waveform draws from, on the page's thread or in worker.ts: the duration, the batches, then done or the error; aborting signal ends the read.
export async function* loadPeaks(url: string, samplesPerPeak: number, signal?: AbortSignal): AsyncGenerator<Message> {
  try {
    const audio = await openAudio(url);
    // A live read waits at the stream's edge for its next segment, and only closing the Input stops its reloads.
    signal?.addEventListener('abort', audio.close);
    // A waveform destroyed before the chunks start still closes the Input.
    try {
      yield { duration: await audio.duration() };
      const key = `${samplesPerPeak} ${url}`;
      // Storage can be blocked or full, and then the peaks are computed as if nothing were cached.
      const cached = audio.version && (await read<PeakBatch>('scrubline', 'peaks', key, audio.version).catch(() => undefined));
      if (cached) {
        yield cached;
      } else {
        const peaks: PeakBatch = { sampleRate: 0, data: [] };
        for await (const batch of computePeaks(audio.chunks, samplesPerPeak)) {
          yield batch;
          peaks.sampleRate = batch.sampleRate;
          peaks.data.push(...batch.data);
          // A live stream's playlist grows while it's read.
          if (!audio.version) {
            yield { duration: await audio.duration() };
          }
        }
        // Before done, since the page terminates the worker on done.
        if (audio.version) {
          await write('scrubline', 'peaks', key, audio.version, peaks).catch(() => {});
        }
      }
    } finally {
      audio.close();
      signal?.removeEventListener('abort', audio.close);
    }
    yield { done: true };
  } catch (error) {
    yield { error };
  }
}
