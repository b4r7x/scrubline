import Hls from 'hls.js';
import { attachAudio } from './audio';
import { attachPeaks } from './peaks';
import { renderUrlForm } from './url-form';
import { attachThumbnails } from './thumbnails';
import { attachWaveform } from './waveform';

const controls = document.querySelector<HTMLDivElement>('#controls')!;
const video = document.querySelector<HTMLVideoElement>('#video')!;
const panels = document.querySelector<HTMLDivElement>('#panels')!;

let hls: Hls | null = null;
let destroyPanels: (() => void)[] = [];

function load(url: string): void {
  hls?.destroy();
  destroyPanels.forEach((destroy) => destroy());
  hls = new Hls();
  hls.attachMedia(video);
  panels.replaceChildren();
  attachAudio(url, panels);
  destroyPanels = [
    attachWaveform(url, panels, video),
    attachThumbnails(url, panels, video),
    attachPeaks(url, panels),
  ];
  hls.loadSource(url);
}

renderUrlForm(controls, load);
