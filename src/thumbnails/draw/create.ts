import { dispatchError } from '../../core/events';
import { read, write } from '../../core/idb/request';
import { times } from '../data/times';
import type { Thumbnails, ThumbnailsOptions } from '../types';

// The width of YouTube's storyboard frames.
const WIDTH = 160;

/**
 * Draws a strip of the stream's frames on a canvas appended to `container`: as many 160 px wide
 * frames as its width takes, side by side, each showing the moment at its left edge, or the
 * I-frame at or before it when the master lists an I-frame playlist, no two frames share one and
 * the stream isn't live. A VOD drawn before at the same width is drawn again from IndexedDB,
 * after fetching only its playlists. A live stream's strip is drawn again each time its playlist
 * lists more, and `load` fires when it ends. When the container's width changes, the strip is
 * drawn again at the new width once it has stayed the same for 200 ms, and `load` fires again.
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
  let reading = new AbortController();
  // Not imported up top, so an app whose waveform has a worker loads Mediabunny only once a strip starts.
  const openVideo = () => import('../../core/video/decode').then((decode) => decode.openVideo(href));
  let opened = openVideo();
  let timer = 0;
  const sizes = new ResizeObserver(() => {
    clearTimeout(timer);
    // Each draw fetches the playlists or decodes again, so a window being dragged wide gets one draw, not one a frame.
    timer = window.setTimeout(() => {
      // The width alone: every draw changes the height, and a hidden or removed strip is 0 wide.
      if (canvas.clientWidth > 0 && canvas.clientWidth !== canvas.width) {
        reading.abort();
        reading = new AbortController();
        canvas.width = canvas.clientWidth;
        // A live stream keeps its read: a new one would count time from the first segment its playlist lists by then.
        opened = opened.then((video) => (video.version ? (video.close(), openVideo()) : video), openVideo);
        draw(reading.signal);
      }
    }, 200);
  });
  sizes.observe(canvas);
  const strip: Thumbnails = Object.assign(new EventTarget(), {
    destroy() {
      sizes.disconnect();
      reading.abort();
      // A live strip waits between reloads, and only closing the Input stops them.
      opened.then((video) => video.close(), () => {});
      canvas.remove();
    },
  });

  async function draw(signal: AbortSignal): Promise<void> {
    try {
      const video = await opened;
      try {
        const key = `${canvas.width} ${href}`;
        const cached = !signal.aborted && video.version && (await read<Blob>('scrubline-strips', 'strips', key, video.version));
        if (signal.aborted) {
          return;
        }
        if (cached) {
          const image = await createImageBitmap(cached);
          if (signal.aborted) {
            image.close();
            return;
          }
          canvas.height = image.height;
          context.drawImage(image, 0, 0);
          image.close();
        } else {
          async function tiles(duration: number): Promise<void> {
            let x = 0;
            for await (const { image } of video.frames(times([], duration, (duration * WIDTH) / canvas.width), WIDTH)) {
              // Leaving the loop ends the decode.
              if (signal.aborted) {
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
            if (signal.aborted) {
              return;
            }
            // Kept on the read, so a draw after a resize starts from the duration listed last, which its durations() yields again.
            if (duration !== video.duration) {
              video.duration = duration;
              await tiles(duration);
            }
          }
          // Before load, so a strip started on load finds it in the cache.
          if (!signal.aborted && video.version) {
            const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
            if (blob && !signal.aborted) {
              await write('scrubline-strips', 'strips', key, video.version, blob);
            }
          }
        }
        if (!signal.aborted) {
          strip.dispatchEvent(new Event('load'));
        }
      } finally {
        // A VOD's read ends with its draw.
        if (video.version) {
          video.close();
        }
      }
    } catch (error) {
      if (!signal.aborted) {
        dispatchError(strip, error);
      }
    }
  }

  draw(reading.signal);
  return strip;
}
