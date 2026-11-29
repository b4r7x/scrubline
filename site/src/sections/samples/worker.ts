import { createWaveform } from 'scrubline';
import ScrublineWorker from 'scrubline/worker?worker';

createWaveform({
  container: document.getElementById('waveform')!,
  media: document.querySelector('video')!,
  url: 'https://example.com/master.m3u8',
  worker: () => new ScrublineWorker(),
});
