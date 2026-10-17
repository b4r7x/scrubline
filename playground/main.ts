import Hls, { Events, type ErrorData } from 'hls.js';
import { resetInspector, showAudioPlaylist, showLevelPlaylist, showManifest } from './inspect';

const form = document.querySelector<HTMLFormElement>('#form')!;
const urlInput = document.querySelector<HTMLInputElement>('#url')!;
const video = document.querySelector<HTMLVideoElement>('#video')!;
const errorBox = document.querySelector<HTMLParagraphElement>('#error')!;

let hls: Hls | null = null;

function load(url: string): void {
  hls?.destroy();
  errorBox.textContent = '';
  urlInput.value = url;
  resetInspector();

  hls = new Hls();
  hls.on(Events.ERROR, (_event, data: ErrorData) => {
    errorBox.textContent = `${data.type} / ${data.details} (fatal: ${data.fatal})`;
  });
  hls.on(Events.MANIFEST_PARSED, (_event, data) => showManifest(data));
  hls.on(Events.LEVEL_LOADED, (_event, data) => showLevelPlaylist(data));
  hls.on(Events.AUDIO_TRACK_LOADED, (_event, data) => showAudioPlaylist(data));
  hls.attachMedia(video);
  hls.loadSource(url);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  load(urlInput.value);
});

document.querySelectorAll<HTMLButtonElement>('button[data-url]').forEach((button) => {
  button.addEventListener('click', () => load(button.dataset.url!));
});
