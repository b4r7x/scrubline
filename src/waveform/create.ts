import { audioInfo } from '../core/audio/decode';
import { columns } from './columns';
import { peaks } from './peaks';
import type { FullAppearance, Paint, Waveform, WaveformAppearance, WaveformOptions } from './types';

const SAMPLES_PER_PEAK = 480;

type Colors = { bar: CanvasPaint; progress: CanvasPaint };
type CanvasPaint = string | CanvasGradient;

/** Draws the stream's waveform on a canvas appended to `container`, with a playhead following `media`. */
export function createWaveform({ container, media, url, appearance: initial = {} }: WaveformOptions): Waveform {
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

  const waveform = Object.assign(new EventTarget(), {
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
    },
    destroy() {
      stopped = true;
      root.remove();
    },
  });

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

  async function run(): Promise<void> {
    try {
      duration = (await audioInfo(url)).duration;
      for await (const batch of peaks(url, SAMPLES_PER_PEAK)) {
        // Leaving the loop stops the decode.
        if (stopped) {
          return;
        }
        secondsPerPeak = SAMPLES_PER_PEAK / batch.sampleRate;
        pairs.push(...batch.data);
        render();
      }
    } catch (error) {
      if (!stopped) {
        stopped = true;
        dispatchError(waveform, error);
      }
      return;
    }
    if (!stopped) {
      waveform.dispatchEvent(new Event('load'));
    }
  }

  function render(): void {
    if (secondsPerPeak > 0) {
      const { width, gap } = appearance.bar;
      const count = Math.floor((canvas.width + gap) / (width + gap));
      draw(context, progressContext, columns(pairs, secondsPerPeak, duration, count), appearance, colors);
    }
  }

  function frame(): void {
    if (stopped) {
      return;
    }
    if (duration > 0) {
      const x = Math.floor((media.currentTime / duration) * canvas.width);
      canvas.style.clipPath = `inset(0 0 0 ${x}px)`;
      progress.style.clipPath = `inset(0 ${canvas.width - x}px 0 0)`;
      playhead.style.transform = `translateX(${x}px)`;
    }
    requestAnimationFrame(frame);
  }

  // It never rejects: a failure becomes the error event.
  run();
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

export function dispatchError(target: EventTarget, error: unknown): void {
  if (target.dispatchEvent(new ErrorEvent('error', { error, cancelable: true }))) {
    reportError(error);
  }
}

function draw(
  context: CanvasRenderingContext2D,
  progressContext: CanvasRenderingContext2D,
  bars: number[],
  { bar, align, normalize, gain }: FullAppearance,
  colors: Colors,
): void {
  const { width, height } = context.canvas;
  const { width: barWidth, gap, radius, minHeight } = bar;

  let peak = 0;
  for (const value of bars) {
    peak = Math.max(peak, Math.abs(value));
  }
  const scale = normalize && peak > 0 ? gain / peak : gain;
  const path = new Path2D();
  for (let i = 0; i < bars.length / 2; i++) {
    const min = bars[2 * i] * scale;
    const max = bars[2 * i + 1] * scale;
    const size = align === 'center' ? ((max - min) * height) / 2 : Math.max(-min, max) * height;
    const drawn = Math.max(size, minHeight);
    const y =
      align === 'center' ? ((1 - max) * height) / 2 - (drawn - size) / 2 : align === 'top' ? 0 : height - drawn;
    const x = i * (barWidth + gap);
    path.roundRect(x, y, barWidth, drawn, radius);
  }
  context.clearRect(0, 0, width, height);
  context.fillStyle = colors.bar;
  context.fill(path);
  progressContext.clearRect(0, 0, width, height);
  progressContext.fillStyle = colors.progress;
  progressContext.fill(path);
}
