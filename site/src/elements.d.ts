import 'solid-js';
import type { WaveformAppearance } from 'scrubline';

// Solid sets a custom element's props as properties, so `for` goes through attr:.
declare module 'solid-js' {
  namespace JSX {
    interface IntrinsicElements {
      'scrubline-waveform': HTMLAttributes<HTMLElementTagNameMap['scrubline-waveform']> & { src?: string; worker?: () => Worker; appearance?: WaveformAppearance };
      'scrubline-thumbnails': HTMLAttributes<HTMLElementTagNameMap['scrubline-thumbnails']> & { src?: string };
    }
    interface ExplicitAttributes {
      for: string;
    }
  }
}
