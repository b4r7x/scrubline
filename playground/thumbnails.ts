import { createThumbnails, type Thumbnails } from 'scrubline';

export function attachThumbnails(url: string, root: HTMLElement, video: HTMLVideoElement): () => void {
  const el = document.createElement('p');
  // A strip drawn before at this width comes from IndexedDB, after fetching only its playlists.
  const forget = document.createElement('button');
  forget.type = 'button';
  forget.textContent = 'Clear cache and redraw';
  const container = document.createElement('div');
  container.style.width = `${video.width}px`;
  root.append(el, forget, container);

  let strip: Thumbnails;
  function draw(): void {
    el.textContent = 'Thumbnails: decoding…';
    const started = performance.now();
    strip = createThumbnails({ container, url });
    strip.addEventListener('load', () => {
      el.textContent = `Thumbnails: drawn in ${((performance.now() - started) / 1000).toFixed(1)} s`;
    });
    strip.addEventListener('error', (event) => {
      event.preventDefault();
      el.textContent = `Thumbnails: ${event.error.message}`;
    });
  }

  forget.addEventListener('click', () => {
    strip.destroy();
    // IndexedDB opens the database for the new strip's cache read only once the delete is done.
    indexedDB.deleteDatabase('scrubline-strips');
    draw();
  });
  draw();
  return () => strip.destroy();
}
