import { decodeFrames } from '../../core/video/decode';
import type { Thumbnail } from '../../core/video/types';
import type { ThumbnailOptions } from '../types';
import { times } from './times';

/** Yields frames of the stream's lowest-bitrate video as they decode: one at the start of each segment, or one every `interval` seconds. */
export function thumbnails(url: string, { width, interval }: ThumbnailOptions = {}): AsyncGenerator<Thumbnail> {
  return decodeFrames(url, (starts, duration) => times(starts, duration, interval), width);
}
