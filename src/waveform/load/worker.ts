import { loadPeaks } from './load.ts';

export type Request = { url: string; samplesPerPeak: number };

// Decodes and computes the peaks off the page's thread, so a slow phone doesn't stutter while it fills in.
onmessage = async ({ data: { url, samplesPerPeak } }: MessageEvent<Request>) => {
  for await (const message of loadPeaks(url, samplesPerPeak)) {
    postMessage(message);
  }
};
