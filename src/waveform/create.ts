import { audioInfo } from '../core/audio/decode';
import { columns } from './columns';
import { peaks } from './peaks';

const SAMPLES_PER_PEAK = 480;
const HEIGHT = 100;

export type WaveformOptions = {
  container: HTMLElement;
  media: HTMLMediaElement;
  url: string;
};

export type Waveform = {
  // Settles once the whole stream is drawn or the waveform is destroyed; rejects if it can't be decoded.
  done: Promise<void>;
  destroy(): void;
};

// Appends a canvas as wide as the container, draws the waveform of the stream's audio into it as
// it decodes, and keeps a playhead on media.currentTime. Audio and media both start at 0.
export function createWaveform({ container, media, url }: WaveformOptions): Waveform {
  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  container.append(canvas);
  canvas.width = canvas.clientWidth;
  canvas.height = HEIGHT;

  const pairs: number[] = [];
  let secondsPerPeak = 0;
  let duration = 0;
  let destroyed = false;

  async function run(): Promise<void> {
    // From the playlists, so the picture has its final scale while the decode fills it in.
    duration = (await audioInfo(url)).duration;
    for await (const batch of peaks(url, SAMPLES_PER_PEAK)) {
      // Leaving the loop stops the decode.
      if (destroyed) {
        return;
      }
      secondsPerPeak = SAMPLES_PER_PEAK / batch.sampleRate;
      pairs.push(...batch.data);
    }
  }

  // Every frame, so the playhead moves smoothly. It's cheap: one bar per column, not per pair.
  function frame(): void {
    if (destroyed) {
      return;
    }
    if (secondsPerPeak > 0) {
      draw(canvas, columns(pairs, secondsPerPeak, duration, canvas.width), media.currentTime / duration);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    done: run(),
    destroy() {
      destroyed = true;
      canvas.remove();
    },
  };
}

function draw(canvas: HTMLCanvasElement, bars: number[], playhead: number): void {
  const context = canvas.getContext('2d')!;
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);

  context.fillStyle = 'black';
  for (let x = 0; x < bars.length / 2; x++) {
    const top = ((1 - bars[2 * x + 1]) * height) / 2;
    const bottom = ((1 - bars[2 * x]) * height) / 2;
    context.fillRect(x, top, 1, bottom - top);
  }

  context.fillStyle = 'red';
  context.fillRect(Math.floor(playhead * width), 0, 1, height);
}
