/** A frame's place on a sprite sheet, in pixels. */
export type Tile = { x: number; y: number; width: number; height: number };

/** The size of a sprite sheet and where each frame goes on it, as sprite() lays them out. */
export type Sprite = { width: number; height: number; tiles: Tile[] };

/** The options of thumbnails(). */
export type ThumbnailOptions = {
  /** In pixels; the height keeps the video's aspect ratio. @default the video's own width */
  width?: number;
  /** Seconds between two frames. @default a frame at the start of each segment */
  interval?: number;
};
