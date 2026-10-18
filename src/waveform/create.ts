import { audioInfo } from '../core/audio/decode';
import { columns } from './columns';
import { peaks } from './peaks';
import type { FullAppearance, Paint, Waveform, WaveformAppearance, WaveformOptions } from './types';

const SAMPLES_PER_PEAK = 480;

type Colors = { wave: CanvasPaint; progress: CanvasPaint; playhead: CanvasPaint };
type CanvasPaint = string | CanvasGradient;

/** Draws the stream's waveform on a canvas appended to `container`, with a playhead following `media`. */
export function createWaveform({ container, media, url, appearance: initial = {} }: WaveformOptions): Waveform {
  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  // A canvas can't resolve var() or currentColor, so hidden spans do; their 1 ms transition flags a change.
  const sensors = document.createElement('div');
  sensors.style.cssText = 'position: absolute; visibility: hidden';
  container.append(canvas, sensors);
  canvas.width = canvas.clientWidth;
  const context = canvas.getContext('2d')!;
  let appearance = withDefaults(initial);
  let read = style(appearance);
  let colors = read();
  sensors.addEventListener('transitionend', () => {
    colors = read();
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
    },
    destroy() {
      stopped = true;
      canvas.remove();
      sensors.remove();
    },
  });

  function style({ height, color, progressColor, playhead }: FullAppearance): () => Colors {
    canvas.height = height;
    sensors.replaceChildren();
    const wave = paint(color);
    const progress = paint(progressColor);
    const head = paint(playhead.color);
    return () => ({ wave: wave(), progress: progress(), playhead: head() });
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

  function frame(): void {
    if (stopped) {
      return;
    }
    if (secondsPerPeak > 0) {
      const { width, gap } = appearance.bar;
      const count = Math.floor((canvas.width + gap) / (width + gap));
      draw(context, columns(pairs, secondsPerPeak, duration, count), media.currentTime / duration, appearance, colors);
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
  color = 'var(--scrubline-color, currentColor)',
  progressColor = 'var(--scrubline-progress-color, var(--scrubline-color, currentColor))',
  bar: { width = 1, gap = 0, radius = 0, minHeight = 0 } = {},
  align = 'center',
  normalize = false,
  gain = 1,
  playhead: { color: playheadColor = 'var(--scrubline-playhead-color, red)', width: playheadWidth = 1 } = {},
}: WaveformAppearance): FullAppearance {
  return {
    height,
    color,
    progressColor,
    bar: { width, gap, radius, minHeight },
    align,
    normalize,
    gain,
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
  bars: number[],
  playhead: number,
  { bar, align, normalize, gain, playhead: { width: playheadWidth } }: FullAppearance,
  colors: Colors,
): void {
  const { width, height } = context.canvas;
  const { width: barWidth, gap, radius, minHeight } = bar;
  context.clearRect(0, 0, width, height);

  let peak = 0;
  for (const value of bars) {
    peak = Math.max(peak, Math.abs(value));
  }
  const scale = normalize && peak > 0 ? gain / peak : gain;
  const playheadX = Math.floor(playhead * width);
  const unplayed = new Path2D();
  const played = new Path2D();
  for (let i = 0; i < bars.length / 2; i++) {
    const min = bars[2 * i] * scale;
    const max = bars[2 * i + 1] * scale;
    const size = align === 'center' ? ((max - min) * height) / 2 : Math.max(-min, max) * height;
    const drawn = Math.max(size, minHeight);
    const y =
      align === 'center' ? ((1 - max) * height) / 2 - (drawn - size) / 2 : align === 'top' ? 0 : height - drawn;
    const x = i * (barWidth + gap);
    (x < playheadX ? played : unplayed).roundRect(x, y, barWidth, drawn, radius);
  }
  context.fillStyle = colors.wave;
  context.fill(unplayed);
  context.fillStyle = colors.progress;
  context.fill(played);

  context.fillStyle = colors.playhead;
  context.fillRect(playheadX, 0, playheadWidth, height);
}
