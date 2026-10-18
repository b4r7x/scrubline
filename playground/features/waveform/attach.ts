import { createWaveform, type Paint, type Waveform, type WaveformAppearance } from 'scrubline';

const rectified: Paint = { direction: 'horizontal', stops: [[0, '#3a6'], [1, '#36a']] };
const presets: Record<string, WaveformAppearance> = {
  Default: {},
  SoundCloud: {
    height: 80,
    bar: { width: 2, gap: 1, color: '#999' },
    progress: { color: { direction: 'vertical', stops: [[0, '#f70'], [1, '#f30']] } },
    align: 'bottom',
    normalize: true,
    playhead: { width: 0 },
  },
  Pills: {
    height: 40,
    bar: { width: 3, gap: 2, radius: 1.5, minHeight: 3, color: '#c4c9cc' },
    progress: { color: '#3390ec' },
    normalize: true,
    playhead: { width: 0 },
  },
  Rectified: {
    height: 60,
    bar: { color: rectified },
    progress: { color: rectified },
    align: 'bottom',
    gain: 2,
    playhead: { color: '#fc0', width: 2 },
  },
};

export function attachWaveform(url: string, root: HTMLElement, video: HTMLVideoElement): Waveform {
  const el = document.createElement('p');
  el.textContent = 'Waveform: decoding…';
  const select = document.createElement('select');
  for (const name of Object.keys(presets)) {
    select.append(new Option(name));
  }
  const container = document.createElement('div');
  container.style.width = `${video.width}px`;
  root.append(el, select, container);

  const started = performance.now();
  const waveform = createWaveform({ container, media: video, url });
  select.addEventListener('change', () => waveform.setAppearance(presets[select.value]));
  waveform.addEventListener('load', () => {
    el.textContent = `Waveform: drawn in ${((performance.now() - started) / 1000).toFixed(1)} s`;
  });
  waveform.addEventListener('error', (event) => {
    event.preventDefault();
    el.textContent = `Waveform: ${event.error.message}`;
  });
  return waveform;
}
