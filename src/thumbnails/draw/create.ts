import { followDensity } from '../../core/density.ts';
import { dispatchError } from '../../core/events.ts';
import { read, write } from '../../core/idb/request.ts';
import { times } from '../data/times.ts';
import type { Thumbnails, ThumbnailsOptions } from '../types.ts';

// The width of YouTube's storyboard frames, in CSS pixels.
const WIDTH = 160;

/**
 * Draws a strip of the stream's frames on a canvas appended to `container`: as many 160 px wide
 * frames as its width takes, side by side, each showing the moment at its left edge, or the
 * I-frame at or before it when the master lists an I-frame playlist, no two frames share one and
 * the stream isn't live. It has a canvas pixel per screen pixel, so the frames are sharp on a
 * dense screen. A VOD drawn before at the same width and pixel density is drawn again from
 * IndexedDB, after fetching only its playlists. A live stream's strip is drawn again each time
 * its playlist lists more, and `load` fires when it ends. When the container's width or the
 * screen's pixel density changes, the strip is drawn again once it has stayed the same for
 * 200 ms, and `load` fires again.
 */
export function createThumbnails({ container, url }: ThumbnailsOptions): Thumbnails {
  // Absolute, so the cache has one key per stream whichever way its URL was written.
  const href = new URL(url, document.baseURI).href;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display: block; width: 100%';
  container.append(canvas);
  let cssWidth = 0;
  let ratio = 0;
  size();
  // The first frame gives the height.
  canvas.height = 0;
  const context = canvas.getContext('2d')!;
  let reading = new AbortController();
  const destroyed = new AbortController();
  // Not imported up top, so an app whose waveform has a worker loads Mediabunny only once a strip starts.
  const openVideo = () => import('../../core/video/decode.ts').then((decode) => decode.openVideo(href));
  let opened = openVideo();
  let timer = 0;
  // Each draw fetches the playlists or decodes again, so a window being dragged wide gets one draw, not one a frame, and so does a zoom, which changes both the width and the density.
  const resize = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      // Not the height: every draw changes it, and a hidden or removed strip is 0 wide.
      const width = canvas.clientWidth && parseFloat(getComputedStyle(canvas).width);
      if (width > 0 && (width !== cssWidth || devicePixelRatio !== ratio)) {
        reading.abort();
        reading = new AbortController();
        // The strip keeps its height on the page until a frame sets it.
        const height = canvas.height / ratio;
        size();
        canvas.height = Math.round(height * ratio);
        // A live stream keeps its read: a new one would count time from the first segment its playlist lists by then.
        opened = opened.then((video) => (video.version ? (video.close(), openVideo()) : video), openVideo);
        draw(reading.signal);
      }
    }, 200);
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const strip: Thumbnails = Object.assign(new EventTarget(), {
    destroy() {
      sizes.disconnect();
      destroyed.abort();
      reading.abort();
      // A live strip waits between reloads, and only closing the Input stops them.
      opened.then((video) => video.close(), () => {});
      canvas.remove();
    },
  });

  // A canvas pixel per screen pixel, from the exact width before transforms, which clientWidth rounds. With no box, hidden or removed, the computed width is 100% or empty, and clientWidth's 0 is taken instead.
  function size(): void {
    ratio = devicePixelRatio;
    cssWidth = canvas.clientWidth && parseFloat(getComputedStyle(canvas).width);
    canvas.width = Math.round(cssWidth * ratio);
  }

  async function draw(signal: AbortSignal): Promise<void> {
    try {
      const video = await opened;
      try {
        const tile = Math.ceil(WIDTH * ratio);
        const key = `${canvas.width} ${tile} ${href}`;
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
            for await (const { image } of video.frames(times([], duration, (duration * WIDTH) / cssWidth), tile)) {
              // Leaving the loop ends the decode.
              if (signal.aborted) {
                return;
              }
              // Setting the height clears the canvas, so a redraw keeps it.
              if (canvas.height !== image.height) {
                canvas.height = image.height;
              }
              context.drawImage(image, Math.round(x), 0);
              image.close();
              x += WIDTH * ratio;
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
  followDensity(destroyed.signal, resize);
  return strip;
}
