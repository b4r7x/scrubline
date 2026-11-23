import { type Bar, bars } from './bars';
import { columns } from '../data/columns';
import type { FullAppearance, Paint, Waveform, WaveformAppearance, WaveformOptions } from '../types';
import type { Message } from '../load/load';
import type { Request } from '../load/worker';

const SAMPLES_PER_PEAK = 480;
const SEEK_STEP = 5;
const SLIDER_ATTRIBUTES = ['role', 'tabindex', 'aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'];

type Colors = { bar: CanvasPaint; progress: CanvasPaint };
type CanvasPaint = string | CanvasGradient;

/**
 * Draws the stream's waveform on a canvas appended to `container`, with a playhead following `media`.
 * A press, a drag or the arrow keys on it seek `media`, unless `readOnly`.
 */
export function createWaveform({
  container,
  media,
  url,
  appearance: initial = {},
  readOnly: initialReadOnly = false,
  worker: makeWorker,
}: WaveformOptions): Waveform {
  // The media can run a little past the audio, and the playhead with it.
  const root = document.createElement('div');
  root.style.cssText = 'position: relative; overflow: hidden';
  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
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
  canvas.width = progress.width = canvas.clientWidth;
  const context = canvas.getContext('2d')!;
  const progressContext = progress.getContext('2d')!;
  let appearance = withDefaults(initial);
  let read = style(appearance);
  let colors = read();
  sensors.addEventListener('transitionend', () => {
    colors = read();
    render();
  });

  const pairs: number[] = [];
  let secondsPerPeak = 0;
  let duration = 0;
  let stopped = false;
  // Batches come one per audio frame; drawing each would redraw the whole waveform thousands of times.
  let dirty = false;
  let readOnly = false;
  // The whole second aria-valuenow was last set to, so a frame writes ARIA only when it changes.
  let second = -1;

  // A class, not Object.assign, because Object.assign would copy the readOnly getter's value.
  const waveform = new (class extends EventTarget {
    setAppearance(next: WaveformAppearance | ((appearance: FullAppearance) => void)) {
      if (typeof next === 'function') {
        const copy = structuredClone(appearance);
        next(copy);
        appearance = copy;
      } else {
        appearance = withDefaults(next);
      }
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
        root.role = 'slider';
        root.tabIndex = 0;
        root.ariaLabel = 'Seek';
        root.ariaValueMin = '0';
        root.style.touchAction = root.style.userSelect = 'none';
        root.style.cursor = 'pointer';
        second = -1;
      }
    }
    destroy() {
      stopped = true;
      worker?.terminate();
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
    let time: number;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      time = media.currentTime - SEEK_STEP;
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      time = media.currentTime + SEEK_STEP;
    } else if (event.key === 'Home') {
      time = 0;
    } else if (event.key === 'End') {
      time = duration;
    } else {
      return;
    }
    event.preventDefault();
    seek(time);
  });

  function seekTo(clientX: number): void {
    const { left, width } = root.getBoundingClientRect();
    seek(((clientX - left) / width) * duration);
  }

  function seek(time: number): void {
    // Before the playlists are read there's no duration to clamp to.
    if (duration === 0) {
      return;
    }
    const event = Object.assign(new Event('seek', { cancelable: true }), {
      time: Math.min(Math.max(time, 0), duration),
    });
    if (waveform.dispatchEvent(event)) {
      media.currentTime = event.time;
    }
  }

  function style({ height, bar, progress: played, playhead: line }: FullAppearance): () => Colors {
    canvas.height = progress.height = height;
    playhead.style.background = line.color;
    playhead.style.width = `${line.width}px`;
    sensors.replaceChildren();
    const barPaint = paint(bar.color);
    const progressPaint = paint(played.color);
    return () => ({ bar: barPaint(), progress: progressPaint() });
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
          ? context.createLinearGradient(0, 0, 0, canvas.height)
          : context.createLinearGradient(0, 0, canvas.width, 0);
      for (const [offset, span] of stops) {
        gradient.addColorStop(offset, getComputedStyle(span).color);
      }
      return gradient;
    };
  }

  function sensor(color: string): HTMLSpanElement {
    const span = document.createElement('span');
    span.style.color = color;
    span.style.transition = 'color 1ms';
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
      const { width, gap } = appearance.bar;
      const count = Math.floor((canvas.width + gap) / (width + gap));
      draw(
        context,
        progressContext,
        bars(columns(pairs, secondsPerPeak, duration, count), appearance),
        appearance.bar,
        colors,
      );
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
      const x = Math.floor((media.currentTime / duration) * canvas.width);
      canvas.style.clipPath = `inset(0 0 0 ${x}px)`;
      progress.style.clipPath = `inset(0 ${canvas.width - x}px 0 0)`;
      playhead.style.transform = `translateX(${x}px)`;
      if (!readOnly && Math.floor(media.currentTime) !== second) {
        second = Math.floor(media.currentTime);
        root.ariaValueMax = String(duration);
        root.ariaValueNow = String(second);
        root.ariaValueText = `${clock(media.currentTime)} of ${clock(duration)}`;
      }
    }
    requestAnimationFrame(frame);
  }

  async function decodeOnPage(href: string): Promise<void> {
    try {
      // Not imported up top, so a page that plugs in the worker doesn't load Mediabunny.
      const { loadPeaks } = await import('../load/load');
      for await (const message of loadPeaks(href, SAMPLES_PER_PEAK)) {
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

  // The worker's location is its script, so a relative URL is resolved here, and both ways cache under one key.
  const href = new URL(url, document.baseURI).href;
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
  requestAnimationFrame(frame);
  return waveform;
}

function withDefaults({
  height = 100,
  bar: { width = 1, gap = 0, radius = 0, minHeight = 0, color = 'var(--scrubline-color, currentColor)' } = {},
  align = 'center',
  normalize = false,
  gain = 1,
  progress: { color: progressColor = 'var(--scrubline-progress-color, var(--scrubline-color, currentColor))' } = {},
  playhead: { color: playheadColor = 'var(--scrubline-playhead-color, red)', width: playheadWidth = 1 } = {},
}: WaveformAppearance): FullAppearance {
  return {
    height,
    bar: { width, gap, radius, minHeight, color },
    align,
    normalize,
    gain,
    progress: { color: progressColor },
    playhead: { color: playheadColor, width: playheadWidth },
  };
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export function dispatchError(target: EventTarget, error: unknown): void {
  if (target.dispatchEvent(new ErrorEvent('error', { error, cancelable: true }))) {
    reportError(error);
  }
}

function draw(
  context: CanvasRenderingContext2D,
  progressContext: CanvasRenderingContext2D,
  bars: Bar[],
  { width, radius }: FullAppearance['bar'],
  colors: Colors,
): void {
  const path = new Path2D();
  for (const { x, y, height } of bars) {
    path.roundRect(x, y, width, height, radius);
  }
  const { canvas } = context;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = colors.bar;
  context.fill(path);
  progressContext.clearRect(0, 0, canvas.width, canvas.height);
  progressContext.fillStyle = colors.progress;
  progressContext.fill(path);
}
