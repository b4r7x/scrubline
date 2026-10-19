import { openAudio } from '../core/audio/decode';
import { computePeaks } from './peaks';
import type { PeakBatch } from './types';

export type Request = { url: string; samplesPerPeak: number };
export type Message = { duration: number } | PeakBatch | { done: true } | { error: unknown };

// Decodes and computes the peaks off the page's thread, so a slow phone doesn't stutter while it fills in.
onmessage = async ({ data: { url, samplesPerPeak } }: MessageEvent<Request>) => {
  const post = (message: Message) => postMessage(message);
  try {
    const audio = await openAudio(url);
    post({ duration: audio.info.duration });
    for await (const batch of computePeaks(audio.chunks, samplesPerPeak)) {
      post(batch);
    }
    post({ done: true });
  } catch (error) {
    post({ error });
  }
};
