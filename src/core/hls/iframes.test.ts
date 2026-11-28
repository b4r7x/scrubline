import { expect, test } from 'vitest';
import { readIFrames } from './iframes';

const base = 'https://cdn.example/stream/v2/iframes.m3u8';

test("gives each TS I-frame its file's head, the bytes before the file's first I-frame", () => {
  const { text, ranges } = readIFrames(
    `#EXTM3U
#EXT-X-I-FRAMES-ONLY
#EXTINF:2,
#EXT-X-BYTERANGE:9212@376
s0.ts
#EXTINF:2,
#EXT-X-BYTERANGE:9400@93624
s0.ts
#EXTINF:2,
#EXT-X-BYTERANGE:9400@376
s1.ts
#EXT-X-ENDLIST
`,
    base,
  );

  expect(text).toBe(`#EXTM3U
#EXT-X-I-FRAMES-ONLY
#EXTINF:2,
https://cdn.example/stream/v2/s0.ts#bytes=0-9587
#EXTINF:2,
https://cdn.example/stream/v2/s0.ts#bytes=0-375,bytes=93624-103023
#EXTINF:2,
https://cdn.example/stream/v2/s1.ts#bytes=0-9775
#EXT-X-ENDLIST
`);
  expect([...ranges]).toEqual([
    ['https://cdn.example/stream/v2/s0.ts#bytes=0-9587', ['bytes=0-9587']],
    ['https://cdn.example/stream/v2/s0.ts#bytes=0-375,bytes=93624-103023', ['bytes=0-375', 'bytes=93624-103023']],
    ['https://cdn.example/stream/v2/s1.ts#bytes=0-9775', ['bytes=0-9775']],
  ]);
});

test('starts a range without an offset where the one before it ended', () => {
  const { ranges } = readIFrames(
    `#EXTM3U
#EXT-X-I-FRAMES-ONLY
#EXTINF:2,
#EXT-X-BYTERANGE:9212@376
s0.ts
#EXTINF:2,
#EXT-X-BYTERANGE:9400
s0.ts
#EXT-X-ENDLIST
`,
    base,
  );

  expect(ranges.get('https://cdn.example/stream/v2/s0.ts#bytes=0-375,bytes=9588-18987')).toEqual([
    'bytes=0-375',
    'bytes=9588-18987',
  ]);
});

test('fetches an fMP4 I-frame by its range alone, and its init by its own', () => {
  const { text, ranges } = readIFrames(
    `#EXTM3U
#EXT-X-I-FRAMES-ONLY
#EXT-X-MAP:URI="main.mp4",BYTERANGE="720@0"
#EXTINF:2,
#EXT-X-BYTERANGE:9645@720
main.mp4
#EXTINF:2,
#EXT-X-BYTERANGE:9867@91474
main.mp4
#EXT-X-ENDLIST
`,
    base,
  );

  expect(text).toContain('#EXT-X-MAP:URI="https://cdn.example/stream/v2/main.mp4#bytes=0-719"');
  expect([...ranges]).toEqual([
    ['https://cdn.example/stream/v2/main.mp4#bytes=0-719', ['bytes=0-719']],
    ['https://cdn.example/stream/v2/main.mp4#bytes=720-10364', ['bytes=720-10364']],
    ['https://cdn.example/stream/v2/main.mp4#bytes=91474-101340', ['bytes=91474-101340']],
  ]);
});
