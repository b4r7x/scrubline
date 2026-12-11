import { expect, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { sprite } from './sprite';
import { thumbnails, videoInfo } from './thumbnails';
import { vtt } from './vtt';

const url = '/sine/separate/master.m3u8';

async function collect<T>(values: AsyncIterable<T>): Promise<T[]> {
  const result: T[] = [];
  for await (const value of values) {
    result.push(value);
  }
  return result;
}

function pixels(image: ImageBitmap): Uint8ClampedArray {
  const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, image.width, image.height).data;
}

test('takes one every interval, at the width asked', async () => {
  const frames = await collect(thumbnails(url, { width: 80, interval: 5 }));

  expect(frames).toHaveLength(2);
  expect(frames[0].time).toBeCloseTo(0);
  expect(frames[1].time).toBeCloseTo(5);
  expect(frames.map((frame) => [frame.image.width, frame.image.height])).toEqual([
    [80, 45],
    [80, 45],
  ]);
});

test('fetches only the segments its frames are in', async () => {
  // Frames at 0 and 3 s: in s0 and s1 of three 2 s segments.
  await commands.recordFetches();
  await collect(thumbnails('/sine/muxed/master.m3u8', { interval: 3 }));
  // Round-trips Playwright so every request event before the last frame lands before the read.
  await page.screenshot({ save: false });

  const segments = (await commands.recordedFetches()).filter((path) => /s\d+\.ts$/.test(path));
  expect(segments.sort()).toEqual(['/sine/muxed/90p/s0.ts', '/sine/muxed/90p/s1.ts']);
});

for (const fixture of ['separate', 'muxed']) {
  test(`takes the frames ffmpeg takes at those times from ${fixture}`, async () => {
    const frames = await collect(thumbnails(`/sine/${fixture}/master.m3u8`));

    expect(frames.map((frame) => frame.time)).toEqual([0, 2, 4]);
    for (const frame of frames) {
      const reference = await createImageBitmap(await (await fetch(`/sine/${fixture}/frames/${frame.time}.png`)).blob());
      expect([frame.image.width, frame.image.height], `at ${frame.time} s`).toEqual([reference.width, reference.height]);
      const a = pixels(frame.image);
      const b = pixels(reference);
      const max = a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - b[i])), 0);
      // The right frame is 12–13 off in blue (Chromium converts with 6-bit fixed point), its neighbours 249 or more.
      expect(max, `at ${frame.time} s`).toBeLessThanOrEqual(64);
    }
  });
}

test("makes a sprite sheet of the frames and its WebVTT track, the last cue up to the video's end", async () => {
  const frames = await collect(thumbnails(url, { width: 160 }));
  const { duration } = await videoInfo(url);
  const { width, height, tiles } = sprite(frames.length, 160, frames[0].image.height, 2);
  const sheet = new OffscreenCanvas(width, height);
  const context = sheet.getContext('2d')!;
  frames.forEach(({ image }, i) => context.drawImage(image, tiles[i].x, tiles[i].y));
  const jpeg = await createImageBitmap(await sheet.convertToBlob({ type: 'image/jpeg' }));

  expect([jpeg.width, jpeg.height]).toEqual([320, 180]);
  expect(vtt(frames.map(({ time }) => time), duration, 'sheet.jpg', tiles)).toBe(
    'WEBVTT\n\n' +
      '00:00:00.000 --> 00:00:02.000\n' +
      'sheet.jpg#xywh=0,0,160,90\n\n' +
      '00:00:02.000 --> 00:00:04.000\n' +
      'sheet.jpg#xywh=160,0,160,90\n\n' +
      '00:00:04.000 --> 00:00:06.000\n' +
      'sheet.jpg#xywh=0,90,160,90\n\n',
  );
});

test("keeps taking a live stream's frames until it ends", async () => {
  const frames = await collect(thumbnails(`/live/g${Math.random().toString(36).slice(2, 8)}/sine/separate/master.m3u8`));

  expect(frames.map((frame) => frame.time)).toEqual([0, 2, 4]);
}, 20_000);

test("keeps taking the frames of a live playlist that drops its old segments", async () => {
  const frames = await collect(thumbnails(`/live/w${Math.random().toString(36).slice(2, 8)}/sine/separate/master.m3u8`));

  expect(frames.map((frame) => frame.time)).toEqual([0, 2, 4]);
}, 20_000);

test('keeps taking one every interval of a live stream', async () => {
  const frames = await collect(thumbnails(`/live/g${Math.random().toString(36).slice(2, 8)}/sine/separate/master.m3u8`, { interval: 5 }));

  expect(frames.map((frame) => frame.time)).toEqual([0, 5]);
}, 20_000);

test("takes a live stream's frames while it's live", async () => {
  const id = `g${Math.random().toString(36).slice(2, 8)}`;
  const taken: number[] = [];
  for await (const frame of thumbnails(`/live/${id}/sine/separate/master.m3u8`)) {
    taken.push(frame.time);
    if (taken.length === 2) {
      break;
    }
  }
  // A `g` stream lists its last segment, and ends, 4 s after its first request.
  const playlist = await (await fetch(`/live/${id}/sine/separate/90p/playlist.m3u8`)).text();

  expect(taken).toEqual([0, 2]);
  expect(playlist).not.toContain('#EXT-X-ENDLIST');
});
