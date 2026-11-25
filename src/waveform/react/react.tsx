import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createWaveform } from '../draw/create';
import type { SeekEvent, Waveform as WaveformInstance, WaveformProps } from '../types';

/** createWaveform as a React component, recreated when `url` or `media` changes and destroyed on unmount. */
export function Waveform({ url, media, appearance, readOnly = false, worker, onLoad, onError, onSeek }: WaveformProps) {
  const container = useRef<HTMLDivElement>(null);
  const [waveform, setWaveform] = useState<WaveformInstance | null>(null);

  // Leaves worker, appearance and readOnly out, so a new inline value doesn't recreate the waveform.
  // A layout effect, so the listeners below are on before a fetch that fails at once fires error.
  useLayoutEffect(() => {
    if (media === null) {
      return;
    }
    const created = createWaveform({ container: container.current!, media, url, appearance, readOnly, worker });
    setWaveform(created);
    return () => created.destroy();
  }, [url, media]);

  useEffect(() => {
    waveform?.setAppearance(appearance ?? {});
  }, [waveform, appearance]);

  useEffect(() => {
    if (waveform !== null) {
      waveform.readOnly = readOnly;
    }
  }, [waveform, readOnly]);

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

  useEffect(() => {
    if (waveform === null || onSeek === undefined) {
      return;
    }
    const listener = (event: SeekEvent) => {
      event.preventDefault();
      onSeek(event.time);
    };
    waveform.addEventListener('seek', listener);
    return () => waveform.removeEventListener('seek', listener);
  }, [waveform, onSeek]);

  return <div ref={container} />;
}
