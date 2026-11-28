import 'solid-js';

// Solid sets a custom element's props as properties, so `for` goes through attr: and the worker through prop:.
declare module 'solid-js' {
  namespace JSX {
    interface IntrinsicElements {
      'scrubline-waveform': HTMLAttributes<HTMLElementTagNameMap['scrubline-waveform']> & { src?: string };
      'scrubline-thumbnails': HTMLAttributes<HTMLElementTagNameMap['scrubline-thumbnails']> & { src?: string };
    }
    interface ExplicitAttributes {
      for: string;
    }
    interface ExplicitProperties {
      worker: () => Worker;
    }
    interface CustomEvents {
      load: Event;
      error: ErrorEvent;
    }
  }
}
