import type { Tile } from '../types.ts';

/** A WebVTT thumbnail track: one cue per frame, from its time to the next frame's, pointing at its tile of the sprite sheet at `url`. */
export function vtt(times: number[], duration: number, url: string, tiles: Tile[]): string {
  const cues = times.map((start, i) => {
    const { x, y, width, height } = tiles[i];
    return `${timestamp(start)} --> ${timestamp(times[i + 1] ?? duration)}\n${url}#xywh=${x},${y},${width},${height}\n\n`;
  });
  return `WEBVTT\n\n${cues.join('')}`;
}

function timestamp(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const h = String(Math.floor(ms / 3_600_000)).padStart(2, '0');
  const m = String(Math.floor((ms % 3_600_000) / 60_000)).padStart(2, '0');
  const s = String(Math.floor((ms % 60_000) / 1000)).padStart(2, '0');
  const f = String(ms % 1000).padStart(3, '0');
  return `${h}:${m}:${s}.${f}`;
}
