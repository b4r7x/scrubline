/** Min/max pairs as peaks() yields them, with the sample rate that places them in time. */
export type PeakBatch = {
  sampleRate: number;
  /** Interleaved min/max pairs, [min0, max0, …]. Pair i starts at i * samplesPerPeak / sampleRate seconds. */
  data: number[];
};

/** A CSS color, including var() and currentColor, or a gradient. */
export type Paint = string | Gradient;

/** A linear gradient across the whole canvas. */
export type Gradient = {
  direction: 'vertical' | 'horizontal';
  /** Offsets from 0 to 1: top to bottom when vertical, left to right when horizontal. */
  stops: [offset: number, color: string][];
};

/** How the waveform looks. Sizes are in CSS pixels; options left out take their defaults. */
export type WaveformAppearance = {
  /** Height of the canvas. @default 100 */
  height?: number;
  bar?: {
    /** @default 1 */
    width?: number;
    /** Space between bars. @default 0 */
    gap?: number;
    /** Corner radius. @default 0 */
    radius?: number;
    /** Silence still gets a bar this tall. @default 0 */
    minHeight?: number;
    /** @default 'var(--scrubline-color, currentColor)' */
    color?: Paint;
  };
  /**
   * Where the bars grow from. center draws the max above the middle and the min below it; top and
   * bottom draw the larger of the two from that edge.
   * @default 'center'
   */
  align?: 'center' | 'top' | 'bottom';
  /** Scales the loudest peak to the full height. @default false */
  normalize?: boolean;
  /** Multiplies the height of every bar. @default 1 */
  gain?: number;
  /** The bars left of the playhead, drawn over the others. */
  progress?: {
    /** @default 'var(--scrubline-progress-color, var(--scrubline-color, currentColor))' */
    color?: Paint;
  };
  /** A line at the media time: an element with `part="playhead"` over the canvas. */
  playhead?: {
    /** @default 'var(--scrubline-playhead-color, red)' */
    color?: string;
    /** `0` hides it. @default 1 */
    width?: number;
  };
};

/** The appearance with every option filled in. */
export type FullAppearance = { [K in keyof WaveformAppearance]-?: Required<NonNullable<WaveformAppearance[K]>> };

/** Options for createWaveform. */
export type WaveformOptions = {
  /** Element the waveform is appended to. It takes its width, and is drawn again when that changes. */
  container: HTMLElement | ShadowRoot;
  /** The playhead follows its currentTime, and a press, a drag or the arrow keys on the waveform set it. */
  media: HTMLMediaElement;
  url: string;
  appearance?: WaveformAppearance;
  /** Shows the playhead but takes no seek. @default false */
  readOnly?: boolean;
  /**
   * Makes a worker from `scrubline/worker` to decode and compute the peaks off the page's thread.
   * Called once per waveform, which terminates the worker on load, error or destroy(). Without it,
   * that work runs on the page's thread. See docs/worker.md.
   */
  worker?: () => Worker;
};

/** Fired before the waveform sets the media's currentTime to `time`. preventDefault() stops that. */
export interface SeekEvent extends Event {
  readonly time: number;
}

type WaveformEventMap = {
  load: Event;
  error: ErrorEvent;
  seek: SeekEvent;
};

/**
 * A waveform being drawn. Fires `load` when the whole stream is drawn and `error` when it can't be
 * decoded. An `error` that no listener calls preventDefault() on is also reported as uncaught.
 * Fires `seek` when it's pressed, dragged or keyed to a time.
 */
export interface Waveform extends EventTarget {
  // The two signatures per method are how lib.dom types an EventTarget's own events.
  addEventListener<K extends keyof WaveformEventMap>(
    type: K,
    listener: (event: WaveformEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ): void;
  removeEventListener<K extends keyof WaveformEventMap>(
    type: K,
    listener: (event: WaveformEventMap[K]) => void,
    options?: boolean | EventListenerOptions,
  ): void;
  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ): void;
  /**
   * Replaces the appearance; options left out return to their defaults. A function instead gets a
   * copy of the current appearance to change: `setAppearance((a) => { a.bar.width = 3; })`.
   */
  setAppearance(appearance: WaveformAppearance | ((appearance: FullAppearance) => void)): void;
  /** Shows the playhead but takes no seek. Setting it doesn't recreate the waveform. */
  readOnly: boolean;
  /** Stops decoding and removes what it appended. No events fire after this. */
  destroy(): void;
}

/** The props of Waveform from scrubline/react. */
export type WaveformProps = {
  url: string;
  /** Can be null until the ref is set; drawing starts once it isn't. */
  media: HTMLMediaElement | null;
  /** Changing it restyles the waveform without recreating it. */
  appearance?: WaveformAppearance;
  /** Called when the whole stream is drawn. */
  onLoad?: () => void;
  /** Called when the stream can't be decoded. The error is then not reported as uncaught. */
  onError?: (error: Error) => void;
  /** Called instead of seeking the media. */
  onSeek?: (time: number) => void;
  /** Shows the playhead but takes no seek. Changing it doesn't recreate the waveform. @default false */
  readOnly?: boolean;
  /** As in createWaveform. Taken when the waveform is created, so a new function doesn't recreate it. */
  worker?: () => Worker;
};
