import { openVideo } from '../../core/video/decode';
import { dispatchError } from '../../waveform/draw/create';
import { times } from '../data/times';
import type { Thumbnails, ThumbnailsOptions } from '../types';
import { readStrip, writeStrip } from './cache';

// The width of YouTube's storyboard frames.
const WIDTH = 160;

/**
 * Draws a strip of the stream's frames on a canvas appended to `container`: as many 160 px wide
 * frames as its width takes, side by side, each showing the moment at its left edge, or the
 * I-frame at or before it when the master lists an I-frame playlist, no two frames share one and
 * the stream isn't live. A VOD drawn before at the same width is drawn again from IndexedDB,
 * after fetching only its playlists. A live stream's strip is drawn again each time its playlist
 * lists more, and `load` fires when it ends.
 */
export function createThumbnails({ container, url }: ThumbnailsOptions): Thumbnails {
  // Absolute, so the cache has one key per stream whichever way its URL was written.
  const href = new URL(url, document.baseURI).href;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display: block; width: 100%';
  container.append(canvas);
  canvas.width = canvas.clientWidth;
  // The first frame gives the height.
  canvas.height = 0;
  const context = canvas.getContext('2d')!;
  const reading = new AbortController();
  const strip: Thumbnails = Object.assign(new EventTarget(), {
    destroy() {
      reading.abort();
      canvas.remove();
    },
  });

  async function draw(): Promise<void> {
    try {
      // Nothing ahead: the frames are segments apart, so what's fetched ahead mostly holds none of them.
      const video = await openVideo(href, 0);
      // A live strip waits between reloads, and only closing the Input stops them.
      reading.signal.addEventListener('abort', video.close);
      try {
        const key = `${canvas.width} ${href}`;
        // Storage can be blocked or full, and then the strip is drawn as if nothing were cached.
        const cached = !reading.signal.aborted && video.version && (await readStrip(key, video.version).catch(() => undefined));
        if (reading.signal.aborted) {
          return;
        }
        if (cached) {
          const image = await createImageBitmap(cached);
          if (reading.signal.aborted) {
            image.close();
            return;
          }
          canvas.height = image.height;
          context.drawImage(image, 0, 0);
          image.close();
        } else {
          async function tiles(duration: number): Promise<void> {
            let x = 0;
            for await (const { image } of video.frames(times(video.starts(), duration, (duration * WIDTH) / canvas.width), WIDTH)) {
              // Leaving the loop ends the decode.
              if (reading.signal.aborted) {
                return;
              }
              // Setting the height clears the canvas, so a redraw keeps it.
              if (canvas.height === 0) {
                canvas.height = image.height;
              }
              context.drawImage(image, x, 0);
              image.close();
              x += WIDTH;
            }
          }
          await tiles(video.duration);
          for await (const duration of video.durations()) {
            if (reading.signal.aborted) {
              return;
            }
            await tiles(duration);
          }
          // Before load, so a strip started on load finds it in the cache.
          if (!reading.signal.aborted && video.version) {
            const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
            if (blob && !reading.signal.aborted) {
              await writeStrip(key, video.version, blob).catch(() => {});
            }
          }
        }
        if (!reading.signal.aborted) {
          strip.dispatchEvent(new Event('load'));
        }
      } finally {
        video.close();
        reading.signal.removeEventListener('abort', video.close);
      }
    } catch (error) {
      if (!reading.signal.aborted) {
        dispatchError(strip, error);
      }
    }
  }

  draw();
  return strip;
}
