import { openAudio } from '../core/audio/decode';
import { readPeaks, writePeaks } from './cache';
import { computePeaks } from './peaks';
import type { PeakBatch } from './types';

export type Request = { url: string; samplesPerPeak: number };
export type Message = { duration: number } | PeakBatch | { done: true } | { error: unknown };

// Decodes and computes the peaks off the page's thread, so a slow phone doesn't stutter while it fills in.
onmessage = async ({ data: { url, samplesPerPeak } }: MessageEvent<Request>) => {
  const post = (message: Message) => postMessage(message);
  try {
    const audio = await openAudio(url);
    post({ duration: audio.duration });
    const key = `${samplesPerPeak} ${url}`;
    // Storage can be blocked or full, and then the peaks are computed as if nothing were cached.
    const cached = audio.version && (await readPeaks(key, audio.version).catch(() => undefined));
    if (cached) {
      audio.close();
      post(cached);
    } else {
      const peaks: PeakBatch = { sampleRate: 0, data: [] };
      for await (const batch of computePeaks(audio.chunks, samplesPerPeak)) {
        post(batch);
        peaks.sampleRate = batch.sampleRate;
        peaks.data.push(...batch.data);
      }
      // Before done, since the page terminates the worker on done.
      if (audio.version) {
        await writePeaks(key, audio.version, peaks).catch(() => {});
      }
    }
    post({ done: true });
  } catch (error) {
    post({ error });
  }
};
