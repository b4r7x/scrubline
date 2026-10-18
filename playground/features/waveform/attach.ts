import { createWaveform, type Waveform } from 'scrubline';

// Returns the waveform so the next load can destroy it, which stops the old decode.
export function attachWaveform(url: string, root: HTMLElement, video: HTMLVideoElement): Waveform {
  const el = document.createElement('p');
  el.textContent = 'Waveform: decoding…';
  const container = document.createElement('div');
  container.style.width = `${video.width}px`;
  root.append(el, container);

  const started = performance.now();
  const waveform = createWaveform({ container, media: video, url });
  waveform.addEventListener('load', () => {
    el.textContent = `Waveform: drawn in ${((performance.now() - started) / 1000).toFixed(1)} s`;
  });
  waveform.addEventListener('error', (event) => {
    event.preventDefault();
    el.textContent = `Waveform: ${event.error.message}`;
  });
  return waveform;
}
