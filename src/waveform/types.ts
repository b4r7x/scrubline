// Pair i starts i * samplesPerPeak / sampleRate seconds into the audio.
export type PeakBatch = {
  sampleRate: number;
  data: number[];
};

export type WaveformOptions = {
  container: HTMLElement | ShadowRoot;
  media: HTMLMediaElement;
  url: string;
};

type WaveformEventMap = {
  // The whole stream is drawn.
  load: Event;
  // The stream can't be decoded. Unless a listener calls preventDefault(), the error is also
  // reported like an uncaught one.
  error: ErrorEvent;
};

// The two signatures per method are how lib.dom types an EventTarget's own events.
export interface Waveform extends EventTarget {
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
  // Stops the decode and removes the canvas. No event comes after it.
  destroy(): void;
}

export type WaveformProps = {
  url: string;
  // Null until the ref of the <video> is set; the waveform waits for it.
  media: HTMLMediaElement | null;
  onLoad?: () => void;
  // Given the error, it isn't reported anywhere else.
  onError?: (error: Error) => void;
};
