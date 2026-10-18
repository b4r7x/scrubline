import type Hls from 'hls.js';
import { createHls } from '../lib/hls';
import { renderUrlForm } from '../features/player/components/url-form';
import { attachError } from '../features/player/components/error';
import { attachManifest } from '../features/manifest/attach';
import { attachPlaylists } from '../features/playlists/attach';
import { attachNetwork } from '../features/network/attach';

const controls = document.querySelector<HTMLDivElement>('#controls')!;
const video = document.querySelector<HTMLVideoElement>('#video')!;
const panels = document.querySelector<HTMLDivElement>('#panels')!;

let hls: Hls | null = null;

function load(url: string): void {
  hls?.destroy();
  hls = createHls(video);
  panels.replaceChildren();
  attachError(hls, panels);
  attachManifest(hls, panels);
  attachPlaylists(hls, panels);
  attachNetwork(hls, panels);
  hls.loadSource(url);
}

renderUrlForm(controls, load);
