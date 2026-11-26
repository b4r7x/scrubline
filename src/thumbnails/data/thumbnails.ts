import { openVideo } from '../../core/video/decode';
import type { Thumbnail } from '../../core/video/types';
import type { ThumbnailOptions } from '../types';
import { times } from './times';

/** Yields frames of the stream's lowest-bitrate video (an I-frame playlist only when there's no other) as they decode: one at the start of each segment, or one every `interval` seconds. */
export async function* thumbnails(url: string, { width, interval }: ThumbnailOptions = {}): AsyncGenerator<Thumbnail> {
  const video = await openVideo(url);
  yield* video.frames(times(video.starts, video.duration, interval), width);
}
