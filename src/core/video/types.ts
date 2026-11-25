/** A frame of the stream's video. */
export type Thumbnail = {
  /** In seconds, from the start of the stream: the frame's own time, at or before the one asked for. */
  time: number;
  image: ImageBitmap;
};
