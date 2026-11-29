import { asc, CanvasSink } from 'mediabunny';
import { hlsInput } from '../hls/input';
import { prefetchingSource } from '../hls/prefetch';
import type { Thumbnail } from './types';

// Reads the cheapest full video's duration, segment starts (a getter: on a live stream, what its playlists list by then) and version (the playlists' text for a VOD) from its playlists; `frames` decodes the frame at or before each time, `width` wide, from the cheapest I-frame playlist when the master lists one, no two times fall on one I-frame and the stream isn't live, else from the full video, fetching `ahead` segments ahead (4 unless given); it can be called again until `close` ends the read; `durations` yields the full video's longer duration each time a live playlist lists more.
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
    // Fetches the track's playlist now, so the source knows its I-frames before `frames` asks for them.
    await track.getDurationFromMetadata({ skipLiveWait: true });
    // The full video's duration and segment starts: an I-frame playlist's sum can fall short of the stream.
    const reference = full ?? track;
    const duration = await reference.getDurationFromMetadata({ skipLiveWait: true });
    if (duration === null) {
      throw new Error(`No duration in the playlists of ${url}`);
    }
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
          const next = (await reference.getDurationFromMetadata({ skipLiveWait: true }))!;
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
