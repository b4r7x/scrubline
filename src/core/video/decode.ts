import { asc, CanvasSink, HLS_FORMATS, Input } from 'mediabunny';
import { prefetchingSource } from '../hls/prefetch';
import type { Thumbnail } from './types';

// The cheapest video's frame at or before each time `at` picks from its segment starts and duration, `width` wide, fetching `ahead` segments ahead (4 unless given).
export async function* decodeFrames(
  url: string,
  at: (starts: number[], duration: number) => number[],
  width?: number,
  ahead?: number,
): AsyncGenerator<Thumbnail> {
  const { source, starts } = prefetchingSource(url, ahead);
  const input = new Input({ source, formats: HLS_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack({ sortBy: async (track) => asc(await track.getBitrate()) });
    if (track === null) {
      throw new Error(`No video track in ${url}`);
    }
    // Fetches the video's media playlist, which gives the source its segment starts.
    const duration = await track.getDurationFromMetadata();
    if (duration === null) {
      throw new Error(`No duration in the playlists of ${url}`);
    }
    for await (const canvas of new CanvasSink(track, { width }).canvasesAtTimestamps(at(starts(), duration))) {
      if (canvas !== null) {
        yield { time: canvas.timestamp, image: await createImageBitmap(canvas.canvas) };
      }
    }
  } finally {
    input.dispose();
  }
}
