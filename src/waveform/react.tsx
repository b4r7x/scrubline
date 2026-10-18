import { useEffect, useRef } from 'react';
import { createWaveform } from './create';

type WaveformProps = {
  url: string;
  // Null until the ref of the <video> is set; the waveform waits for it.
  media: HTMLMediaElement | null;
};

// createWaveform as a component: a new waveform whenever url or media changes, destroyed on unmount.
export function Waveform({ url, media }: WaveformProps) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (container.current === null || media === null) {
      return;
    }
    const waveform = createWaveform({ container: container.current, media, url });
    return () => waveform.destroy();
  }, [url, media]);

  return <div ref={container} />;
}
