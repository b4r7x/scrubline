import { createThumbnails } from 'scrubline';

export function attachThumbnails(url: string, root: HTMLElement, video: HTMLVideoElement): () => void {
  const el = document.createElement('p');
  el.textContent = 'Thumbnails: decoding…';
  const container = document.createElement('div');
  container.style.width = `${video.width}px`;
  root.append(el, container);

  const started = performance.now();
  const strip = createThumbnails({ container, url });
  strip.addEventListener('load', () => {
    el.textContent = `Thumbnails: drawn in ${((performance.now() - started) / 1000).toFixed(1)} s`;
  });
  strip.addEventListener('error', (event) => {
    event.preventDefault();
    el.textContent = `Thumbnails: ${event.error.message}`;
  });
  return () => strip.destroy();
}
