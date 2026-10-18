import Hls from 'hls.js';

export function createHls(video: HTMLVideoElement): Hls {
  const hls = new Hls();
  hls.attachMedia(video);
  return hls;
}
