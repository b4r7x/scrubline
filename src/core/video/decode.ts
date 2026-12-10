import { asc, CanvasSink } from 'mediabunny';
import { hlsInput, trackDuration } from '../hls/input';
import { prefetchingSource } from '../hls/prefetch';
import type { Thumbnail } from './types';

export async function openVideo(url: string, ahead?: number) {
  const { source, version, starts, ask } = prefetchingSource(url, ahead);
  const input = hlsInput(source);
  try {
    const cheapest = (keyOnly: boolean) =>
      input.getPrimaryVideoTrack({ filter: async (track) => (await track.hasOnlyKeyPackets()) === keyOnly, sortBy: async (track) => asc(await track.getBitrate()) });
    const full = await cheapest(false);
    const track = (await cheapest(true)) ?? full;
    if (track === null) {
      throw new Error(`No video track in ${url}`);
    }
    const reference = full ?? track;
    // Reads both playlists at once: the full video's for its duration and segment starts, as an I-frame playlist's sum can fall short of the stream, and the I-frame one, if any, so the source knows its I-frames before `frames` asks.
    const [duration] = await Promise.all([trackDuration(reference, url), track !== reference && track.getDurationFromMetadata({ skipLiveWait: true })]);
    return {
      duration,
      starts,
      version: version(),
      async *frames(times: number[], width?: number): AsyncGenerator<Thumbnail> {
        const asked = ask(times);
        // An I-frame can't give two different frames. On a live playlist Mediabunny places the I-frame track by its media timestamps, so an EXTINF sum can miss its I-frame by more than the 4 ms asked past it.
        const fallback = full !== null && (version() === undefined || new Set(asked).size < asked.length);
        for await (const canvas of new CanvasSink(fallback ? full : track, { width }).canvasesAtTimestamps(fallback ? times : asked)) {
          if (canvas !== null) {
            yield { time: canvas.timestamp, image: await createImageBitmap(canvas.canvas) };
          }
        }
      },
      // The full video's duration each time its playlist lists more, until it ends; nothing for a VOD.
      async *durations(): AsyncGenerator<number> {
        let last = duration;
        for (let interval: number | null = 0; interval !== null; ) {
          await new Promise((resolve) => setTimeout(resolve, interval! * 1000));
          interval = await reference.getLiveRefreshInterval();
          const next = await trackDuration(reference, url);
          if (next !== last) {
            yield (last = next);
          }
        }
      },
      close: () => input.dispose(),
    };
  } catch (error) {
    input.dispose();
    throw error;
  }
}
