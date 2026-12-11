import { bars } from './bars.ts';
import { withDefaults } from './appearance.ts';
import { keyTime, seekTime, valueText } from './slider.ts';
import { columns } from '../data/columns.ts';
import { dispatchError } from '../../core/events.ts';
import type { FullAppearance, Paint, Waveform, WaveformAppearance, WaveformOptions } from '../types.ts';
import type { Message } from '../load/load.ts';
import type { Request } from '../load/worker.ts';

const SAMPLES_PER_PEAK = 480;
const SLIDER_ATTRIBUTES = ['part', 'role', 'tabindex', 'aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'];

type Colors = { bar: CanvasPaint; progress: CanvasPaint };
type CanvasPaint = string | CanvasGradient;

/**
 * Draws the stream's waveform on a canvas appended to `container`, with a playhead following `media`.
 * It's drawn again when the container's width changes.
 * A press, a drag or the arrow keys on it seek `media`, unless `readOnly`.
 * A live stream is drawn as its playlist grows, and `load` fires when it ends.
 */
export function createWaveform({
  container,
  media,
  url,
  appearance: initial = {},
  readOnly: initialReadOnly = false,
  worker: makeWorker,
}: WaveformOptions): Waveform {
  // The worker's location is its script, so a relative URL is resolved here, and both ways cache under one key.
  const href = new URL(url, document.baseURI).href;
  // The media can run a little past the audio, and the playhead with it.
  const root = document.createElement('div');
  root.style.cssText = 'position: relative; overflow: hidden';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display: block; width: 100%';
  // The same bars in the progress color, clipped at the playhead, so a frame moves clips and draws nothing.
  const progress = document.createElement('canvas');
  progress.style.cssText = 'position: absolute; top: 0; left: 0; width: 100%';
  const playhead = document.createElement('div');
  playhead.part = 'playhead';
  playhead.style.cssText = 'position: absolute; top: 0; left: 0; height: 100%; pointer-events: none';
  // A canvas can't resolve var() or currentColor, so hidden spans do; their 1 ms transition flags a change.
  const sensors = document.createElement('div');
  sensors.style.cssText = 'position: absolute; visibility: hidden';
  root.append(canvas, progress, playhead, sensors);
  container.append(root);
  const context = canvas.getContext('2d')!;
  const progressContext = progress.getContext('2d')!;
  let cssWidth = 0;
  let appearance = withDefaults(initial);
  let read = style(appearance);
  let colors = read();
  sensors.addEventListener('transitionend', () => {
    colors = read();
    render();
  });
  // Setting the width clears both canvases, so they're drawn again now, not on the next frame.
  const sizes = new ResizeObserver(() => {
    size();
    colors = read();
    render();
  });
  sizes.observe(canvas);

  const pairs: number[] = [];
  let secondsPerPeak = 0;
  let duration = 0;
  let stopped = false;
  const destroyed = new AbortController();
  // Batches come one per audio frame; drawing each would redraw the whole waveform thousands of times.
  let dirty = false;
  let readOnly = false;
  // The whole second and duration ARIA was last written for, so a frame writes it only when one of them changes.
  let written = '';

  // A class, not Object.assign, because Object.assign would copy the readOnly getter's value.
  const waveform = new (class extends EventTarget {
    setAppearance(next: WaveformAppearance | ((appearance: FullAppearance) => void)) {
      if (typeof next === 'function') {
        const copy = structuredClone(appearance);
        next(copy);
        next = copy;
      }
      appearance = withDefaults(next);
      read = style(appearance);
      colors = read();
      render();
    }
    get readOnly() {
      return readOnly;
    }
    set readOnly(value: boolean) {
      readOnly = value;
      if (value) {
        for (const name of SLIDER_ATTRIBUTES) {
          root.removeAttribute(name);
        }
        root.style.touchAction = root.style.userSelect = root.style.cursor = '';
      } else {
        root.role = root.part = 'slider';
        root.tabIndex = 0;
        root.ariaLabel = 'Seek';
        root.ariaValueMin = '0';
        root.style.touchAction = root.style.userSelect = 'none';
        root.style.cursor = 'pointer';
        written = '';
      }
    }
    destroy() {
      stopped = true;
      destroyed.abort();
      worker?.terminate();
      sizes.disconnect();
      root.remove();
    }
  })();
  waveform.readOnly = initialReadOnly;

  root.addEventListener('pointerdown', (event) => {
    if (!readOnly && event.button === 0) {
      root.setPointerCapture(event.pointerId);
      seekTo(event.clientX);
    }
  });
  root.addEventListener('pointermove', (event) => {
    if (root.hasPointerCapture(event.pointerId)) {
      seekTo(event.clientX);
    }
  });
  root.addEventListener('keydown', (event) => {
    const time = keyTime(event.key, media.currentTime, duration);
    if (time !== undefined) {
      event.preventDefault();
      seek(time);
    }
  });

  function seekTo(clientX: number): void {
    const { left, width } = root.getBoundingClientRect();
    seek(((clientX - left) / width) * duration);
  }

  function seek(wanted: number): void {
    const time = seekTime(wanted, duration);
    if (time !== undefined && !stopped && !readOnly) {
      const event = Object.assign(new Event('seek', { cancelable: true }), { time });
      if (waveform.dispatchEvent(event)) {
        media.currentTime = event.time;
      }
    }
  }

  function style({ height, bar, progress: played, playhead: line }: FullAppearance): () => Colors {
    size();
    // Pinned, so a new width doesn't change the height and call the observer back.
    canvas.style.height = progress.style.height = `${height}px`;
    playhead.style.background = line.color;
    playhead.style.width = `${line.width}px`;
    sensors.replaceChildren();
    const barPaint = paint(bar.color);
    const progressPaint = paint(played.color);
    return () => ({ bar: barPaint(), progress: progressPaint() });
  }

  // A canvas pixel per screen pixel, so the bars are sharp on a dense screen, and a scale that keeps the drawing in CSS pixels.
  function size(): void {
    const ratio = devicePixelRatio;
    cssWidth = canvas.clientWidth;
    canvas.width = progress.width = Math.round(cssWidth * ratio);
    canvas.height = progress.height = Math.round(appearance.height * ratio);
    // Setting the size reset the scale.
    context.scale(ratio, ratio);
    progressContext.scale(ratio, ratio);
  }

  // The query matches only the ratio it was made at, so each change makes one for the next.
  function followDensity(): void {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        size();
        render();
        followDensity();
      },
      { once: true, signal: destroyed.signal },
    );
  }

  function paint(value: Paint): () => CanvasPaint {
    if (typeof value === 'string') {
      const span = sensor(value);
      return () => getComputedStyle(span).color;
    }
    const stops = value.stops.map(([offset, color]) => [offset, sensor(color)] as const);
    return () => {
      const gradient =
        value.direction === 'vertical'
          ? context.createLinearGradient(0, 0, 0, appearance.height)
          : context.createLinearGradient(0, 0, cssWidth, 0);
      for (const [offset, span] of stops) {
        // Out of the page a span has no computed color, and addColorStop throws on ''.
        gradient.addColorStop(offset, getComputedStyle(span).color || 'transparent');
      }
      return gradient;
    };
  }

  function sensor(color: string): HTMLSpanElement {
    const span = document.createElement('span');
    span.style.color = color;
    // Important, so a page's reduced-motion `transition: none !important` doesn't stop it.
    span.style.setProperty('transition', 'color 1ms', 'important');
    sensors.append(span);
    return span;
  }

  function receive(message: Message): void {
    if ('duration' in message) {
      duration = message.duration;
    } else if ('data' in message) {
      secondsPerPeak = SAMPLES_PER_PEAK / message.sampleRate;
      // A cached waveform comes in one batch, too long to spread into push.
      for (const value of message.data) {
        pairs.push(value);
      }
      dirty = true;
    } else if ('error' in message) {
      fail(message.error);
    } else {
      worker?.terminate();
      // Now, not on the next frame: load means drawn, and a hidden tab runs no frames.
      render();
      waveform.dispatchEvent(new Event('load'));
    }
  }

  function fail(error: unknown): void {
    worker?.terminate();
    stopped = true;
    dispatchError(waveform, error);
  }

  function render(): void {
    if (secondsPerPeak > 0) {
      const { width, gap, radius } = appearance.bar;
      const count = Math.floor((cssWidth + gap) / (width + gap));
      const path = new Path2D();
      for (const { x, y, height } of bars(columns(pairs, secondsPerPeak, duration, count), appearance)) {
        path.roundRect(x, y, width, height, radius);
      }
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = colors.bar;
      context.fill(path);
      progressContext.clearRect(0, 0, canvas.width, canvas.height);
      progressContext.fillStyle = colors.progress;
      progressContext.fill(path);
    }
  }

  function frame(): void {
    if (stopped) {
      return;
    }
    if (dirty) {
      dirty = false;
      render();
    }
    if (duration > 0) {
      const x = Math.floor((media.currentTime / duration) * cssWidth);
      canvas.style.clipPath = `inset(0 0 0 ${x}px)`;
      progress.style.clipPath = `inset(0 ${cssWidth - x}px 0 0)`;
      playhead.style.transform = `translateX(${x}px)`;
      const second = Math.floor(media.currentTime);
      if (!readOnly && `${second} ${duration}` !== written) {
        written = `${second} ${duration}`;
        root.ariaValueMax = String(duration);
        root.ariaValueNow = String(second);
        root.ariaValueText = valueText(media.currentTime, duration);
      }
    }
    requestAnimationFrame(frame);
  }

  async function decodeOnPage(href: string): Promise<void> {
    try {
      // Not imported up top, so a page that plugs in the worker doesn't load Mediabunny.
      const { loadPeaks } = await import('../load/load.ts');
      for await (const message of loadPeaks(href, SAMPLES_PER_PEAK, destroyed.signal)) {
        // Leaving the loop ends the decode.
        if (stopped) {
          return;
        }
        receive(message);
      }
    } catch (error) {
      // The chunk with the decoding didn't load, or drawing what came threw.
      if (!stopped) {
        fail(error);
      }
    }
  }

  // Once terminated, by destroy() or on load or error, it sends nothing more.
  const worker = makeWorker?.();
  if (worker) {
    worker.onmessage = ({ data }: MessageEvent<Message>) => receive(data);
    // A script that fails to load fires a plain Event, with no message to pass on.
    worker.onerror = () => fail(new Error(`The waveform's worker didn't start`));
    worker.postMessage({ url: href, samplesPerPeak: SAMPLES_PER_PEAK } satisfies Request);
  } else {
    decodeOnPage(href);
  }
  followDensity();
  requestAnimationFrame(frame);
  return waveform;
}
