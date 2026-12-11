import { expect, test } from 'vitest';
import { sprite } from './sprite.ts';
import { vtt } from './vtt.ts';

test('gives a cue per frame, from its time to the next one, the last one to the end', () => {
  expect(vtt([0, 2, 4], 5, 'sprite.jpg', sprite(3, 160, 90, 2).tiles)).toBe(
    'WEBVTT\n\n' +
      '00:00:00.000 --> 00:00:02.000\n' +
      'sprite.jpg#xywh=0,0,160,90\n\n' +
      '00:00:02.000 --> 00:00:04.000\n' +
      'sprite.jpg#xywh=160,0,160,90\n\n' +
      '00:00:04.000 --> 00:00:05.000\n' +
      'sprite.jpg#xywh=0,90,160,90\n\n',
  );
});

test('writes the time with hours, rounded to the millisecond', () => {
  expect(vtt([3725.007], 3726.0004, 'a.jpg', [{ x: 0, y: 0, width: 1, height: 1 }])).toContain(
    '01:02:05.007 --> 01:02:06.000',
  );
});

test('carries a time rounded up to the next minute', () => {
  expect(vtt([0], 59.9996, 'a.jpg', [{ x: 0, y: 0, width: 1, height: 1 }])).toContain(
    '00:00:00.000 --> 00:01:00.000',
  );
});
