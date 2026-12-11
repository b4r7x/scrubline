import { openVideo } from '../../core/video/decode.ts';
import type { Thumbnail } from '../../core/video/types.ts';
import type { FrameOptions, VideoInfo } from '../types.ts';
import { times } from './times.ts';

/** Yields frames of the stream as they decode: one at the start of each segment, or one every `interval` seconds. They come from its cheapest I-frame playlist, each the I-frame at or before its time, or from its lowest-bitrate video when the master lists no I-frame playlist, two times fall on one I-frame, or the stream is live. On a live stream it keeps yielding as the playlist grows, until it ends; break out of the loop to stop. */
export async function* thumbnails(url: string, { width, interval }: FrameOptions = {}): AsyncGenerator<Thumbnail> {
  const video = await openVideo(url);
  try {
    let asked = -Infinity;
    // The times past the last one asked for, so a frame isn't yielded twice.
    const after = (duration: number) => {
      const next = times(video.starts(), duration, interval).filter((time) => time > asked);
      asked = next.at(-1) ?? asked;
      return next;
    };
    yield* video.frames(after(video.duration), width);
    for await (const duration of video.durations()) {
      yield* video.frames(after(duration), width);
    }
  } finally {
    video.close();
  }
}

/** Returns the duration of the stream's video, from the playlists of its lowest-bitrate video. On a live stream, the duration its playlists list so far. */
export async function videoInfo(url: string): Promise<VideoInfo> {
  const video = await openVideo(url);
  video.close();
  return { duration: video.duration };
}
