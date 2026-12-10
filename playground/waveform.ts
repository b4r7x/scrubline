/// <reference types="vite/client" />
import { createWaveform, type Paint, type Waveform, type WaveformAppearance } from 'scrubline';
import ScrublineWorker from 'scrubline/worker?worker';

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

// Kept across streams, so both ways can be timed on each.
let inWorker = true;

export function attachWaveform(url: string, root: HTMLElement, video: HTMLVideoElement): () => void {
  const el = document.createElement('p');
  const select = document.createElement('select');
  for (const name of Object.keys(presets)) {
    select.append(new Option(name));
  }
  const worker = document.createElement('input');
  worker.type = 'checkbox';
  worker.checked = inWorker;
  const label = document.createElement('label');
  label.append(worker, ' Decode in a worker');
  // A stream drawn before comes from IndexedDB in a fraction of a second, either way.
  const forget = document.createElement('button');
  forget.type = 'button';
  forget.textContent = 'Clear cache and redraw';
  const container = document.createElement('div');
  container.style.width = `${video.width}px`;
  root.append(el, select, label, forget, container);

  let waveform: Waveform;
  function draw(): void {
    el.textContent = 'Waveform: decoding…';
    const way = inWorker ? 'in a worker' : 'on the page';
    const started = performance.now();
    waveform = createWaveform({
      container,
      media: video,
      url,
      appearance: presets[select.value],
      worker: inWorker ? () => new ScrublineWorker() : undefined,
    });
    waveform.addEventListener('load', () => {
      el.textContent = `Waveform: drawn ${way} in ${((performance.now() - started) / 1000).toFixed(1)} s`;
    });
    waveform.addEventListener('error', (event) => {
      event.preventDefault();
      el.textContent = `Waveform: ${event.error.message}`;
    });
  }

  select.addEventListener('change', () => waveform.setAppearance(presets[select.value]));
  worker.addEventListener('change', () => {
    inWorker = worker.checked;
    waveform.destroy();
    draw();
  });
  forget.addEventListener('click', () => {
    waveform.destroy();
    // IndexedDB opens the database for the new waveform's cache read only once the delete is done.
    indexedDB.deleteDatabase('scrubline');
    draw();
  });
  draw();
  return () => waveform.destroy();
}
