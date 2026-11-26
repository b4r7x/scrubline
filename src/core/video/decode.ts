import { asc, CanvasSink, prefer } from 'mediabunny';
import { hlsInput } from '../hls/input';
import { prefetchingSource } from '../hls/prefetch';
import type { Thumbnail } from './types';

// Reads the cheapest full video's (an I-frame playlist only if there's no other) duration, segment starts and version (the playlists' text for a VOD) from its playlists; `frames` decodes the frame at or before each time, `width` wide, fetching `ahead` segments ahead (4 unless given).
export async function openVideo(url: string, ahead?: number) {
  const { source, version, starts } = prefetchingSource(url, ahead);
  const input = hlsInput(source);
  try {
    const track = await input.getPrimaryVideoTrack({
      sortBy: async (track) => [prefer(!(await track.hasOnlyKeyPackets())), asc(await track.getBitrate())],
    });
    if (track === null) {
      throw new Error(`No video track in ${url}`);
    }
    // Fetches the video's media playlist, which gives the source its segment starts.
    const duration = await track.getDurationFromMetadata();
    if (duration === null) {
      throw new Error(`No duration in the playlists of ${url}`);
    }
    return {
      duration,
      starts: starts(),
      version: version(),
      async *frames(times: number[], width?: number): AsyncGenerator<Thumbnail> {
        try {
          for await (const canvas of new CanvasSink(track, { width }).canvasesAtTimestamps(times)) {
            if (canvas !== null) {
              yield { time: canvas.timestamp, image: await createImageBitmap(canvas.canvas) };
            }
          }
        } finally {
          input.dispose();
        }
      },
      close: () => input.dispose(),
    };
  } catch (error) {
    input.dispose();
    throw error;
  }
}
