import { openVideo } from '../../core/video/decode';
import { dispatchError } from '../../waveform/draw/create';
import { times } from '../data/times';
import type { Thumbnails, ThumbnailsOptions } from '../types';

// The width of YouTube's storyboard frames.
const WIDTH = 160;

/**
 * Draws a strip of the stream's frames on a canvas appended to `container`: as many 160 px wide
 * frames as its width takes, side by side, each showing the moment at its left edge.
 */
export function createThumbnails({ container, url }: ThumbnailsOptions): Thumbnails {
  // By the page's <base>, as the waveform resolves it; openVideo alone would go by the page's address.
  const href = new URL(url, document.baseURI).href;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display: block; width: 100%';
  container.append(canvas);
  canvas.width = canvas.clientWidth;
  // The first frame gives the height.
  canvas.height = 0;
  const context = canvas.getContext('2d')!;
  let stopped = false;
  const strip: Thumbnails = Object.assign(new EventTarget(), {
    destroy() {
      stopped = true;
      canvas.remove();
    },
  });

  async function draw(): Promise<void> {
    try {
      let x = 0;
      // Nothing ahead: the frames are segments apart, so what's fetched ahead mostly holds none of them.
      const video = await openVideo(href, 0);
      const at = times(video.starts, video.duration, (video.duration * WIDTH) / canvas.width);
      for await (const { image } of video.frames(at, WIDTH)) {
        // Leaving the loop ends the decode.
        if (stopped) {
          return;
        }
        if (x === 0) {
          canvas.height = image.height;
        }
        context.drawImage(image, x, 0);
        image.close();
        x += WIDTH;
      }
      if (!stopped) {
        strip.dispatchEvent(new Event('load'));
      }
    } catch (error) {
      if (!stopped) {
        dispatchError(strip, error);
      }
    }
  }

  draw();
  return strip;
}
