import { openVideo } from '../../core/video/decode';
import type { Thumbnail } from '../../core/video/types';
import type { ThumbnailOptions } from '../types';
import { times } from './times';

/** Yields frames of the stream as they decode: one at the start of each segment, or one every `interval` seconds. They come from its cheapest I-frame playlist, each the I-frame at or before its time, or from its lowest-bitrate video when the master lists no I-frame playlist, two times fall on one I-frame, or the stream is live. */
export async function* thumbnails(url: string, { width, interval }: ThumbnailOptions = {}): AsyncGenerator<Thumbnail> {
  const video = await openVideo(url);
  try {
    yield* video.frames(times(video.starts, video.duration, interval), width);
  } finally {
    video.close();
  }
}
