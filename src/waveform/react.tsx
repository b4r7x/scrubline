import { useEffect, useRef, useState } from 'react';
import { createWaveform } from './create';
import type { Waveform as WaveformInstance, WaveformProps } from './types';

// createWaveform as a component: a new waveform whenever url or media changes, destroyed on unmount.
// onLoad and onError are listeners on it, so a new function on every render only swaps the listener.
export function Waveform({ url, media, onLoad, onError }: WaveformProps) {
  const container = useRef<HTMLDivElement>(null);
  const [waveform, setWaveform] = useState<WaveformInstance | null>(null);

  useEffect(() => {
    if (container.current === null || media === null) {
      return;
    }
    const created = createWaveform({ container: container.current, media, url });
    setWaveform(created);
    return () => created.destroy();
  }, [url, media]);

  useEffect(() => {
    if (waveform === null || onLoad === undefined) {
      return;
    }
    waveform.addEventListener('load', onLoad);
    return () => waveform.removeEventListener('load', onLoad);
  }, [waveform, onLoad]);

  useEffect(() => {
    if (waveform === null || onError === undefined) {
      return;
    }
    const listener = (event: ErrorEvent) => {
      event.preventDefault();
      onError(event.error);
    };
    waveform.addEventListener('error', listener);
    return () => waveform.removeEventListener('error', listener);
  }, [waveform, onError]);

  return <div ref={container} />;
}
