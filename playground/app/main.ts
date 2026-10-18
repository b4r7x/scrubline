import Hls from 'hls.js';
import { renderUrlForm } from '../features/player/components/url-form';
import { attachAudioSource } from '../features/audio-source/attach';

const controls = document.querySelector<HTMLDivElement>('#controls')!;
const video = document.querySelector<HTMLVideoElement>('#video')!;
const panels = document.querySelector<HTMLDivElement>('#panels')!;

let hls: Hls | null = null;

function load(url: string): void {
  hls?.destroy();
  hls = new Hls();
  hls.attachMedia(video);
  panels.replaceChildren();
  attachAudioSource(hls, panels);
  hls.loadSource(url);
}

renderUrlForm(controls, load);
