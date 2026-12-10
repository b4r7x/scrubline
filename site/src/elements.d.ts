import 'solid-js';

// Solid sets a custom element's props as properties, so `for` goes through attr:.
declare module 'solid-js' {
  namespace JSX {
    interface IntrinsicElements {
      'scrubline-waveform': HTMLAttributes<HTMLElementTagNameMap['scrubline-waveform']> & { src?: string; worker?: () => Worker };
      'scrubline-thumbnails': HTMLAttributes<HTMLElementTagNameMap['scrubline-thumbnails']> & { src?: string };
    }
    interface ExplicitAttributes {
      for: string;
    }
    interface CustomEvents {
      load: Event;
      error: ErrorEvent;
    }
  }
}
