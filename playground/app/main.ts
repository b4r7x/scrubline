import Hls from 'hls.js';
import type { Waveform } from 'scrubline';
import { attachAudio } from '../features/audio/attach';
import { renderUrlForm } from '../features/player/components/url-form';
import { attachWaveform } from '../features/waveform/attach';

const controls = document.querySelector<HTMLDivElement>('#controls')!;
const video = document.querySelector<HTMLVideoElement>('#video')!;
const panels = document.querySelector<HTMLDivElement>('#panels')!;

let hls: Hls | null = null;
let waveform: Waveform | null = null;

function load(url: string): void {
  hls?.destroy();
  waveform?.destroy();
  hls = new Hls();
  hls.attachMedia(video);
  panels.replaceChildren();
  attachAudio(url, panels);
  waveform = attachWaveform(url, panels, video);
  hls.loadSource(url);
}

renderUrlForm(controls, load);
