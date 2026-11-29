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

/** The options of createThumbnails(). */
export type ThumbnailsOptions = {
  /** Element the strip is appended to. It takes its width, and is drawn again when that changes. */
  container: HTMLElement | ShadowRoot;
  url: string;
};

type ThumbnailsEventMap = {
  load: Event;
  error: ErrorEvent;
};

/**
 * A strip of thumbnails being drawn. Fires `load` when every frame is drawn, again after each resize, and `error` when the
 * stream can't be decoded. An `error` that no listener calls preventDefault() on is also reported
 * as uncaught.
 */
export interface Thumbnails extends EventTarget {
  // The two signatures per method are how lib.dom types an EventTarget's own events.
  addEventListener<K extends keyof ThumbnailsEventMap>(
    type: K,
    listener: (event: ThumbnailsEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ): void;
  removeEventListener<K extends keyof ThumbnailsEventMap>(
    type: K,
    listener: (event: ThumbnailsEventMap[K]) => void,
    options?: boolean | EventListenerOptions,
  ): void;
  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ): void;
  /** Stops decoding and removes the canvas. No events fire after this. */
  destroy(): void;
}

/** The props of Thumbnails from scrubline/react. */
export type ThumbnailsProps = {
  url: string;
  /** Called when every frame is drawn, and again after each resize. */
  onLoad?: () => void;
  /** Called when the stream can't be decoded. The error is then not reported as uncaught. */
  onError?: (error: Error) => void;
};
