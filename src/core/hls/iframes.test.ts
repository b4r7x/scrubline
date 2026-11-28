import { expect, test } from 'vitest';
import { fetchAhead, readIFrames, snap } from './iframes';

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

test('asks for a time 4 ms past the start of the I-frame at or before it', () => {
  expect([0, 1.9, 2, 3, 9].map((time) => snap([0, 2, 4], time))).toEqual([0.004, 0.004, 2.004, 2.004, 4.004]);
});

test('leaves a time with no I-frame at or before it as it is', () => {
  expect(snap([0, 2, 4], -1)).toBe(-1);
  expect(snap([], 3)).toBe(3);
});

const segments = ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7'];
const starts = [0, 2, 4, 6, 8, 10, 12, 14];

test('fetches the next 4 I-frames asked along with each one asked', () => {
  expect(fetchAhead({ starts, segments, inits: ['init'] }, [0, 2, 4, 6, 8, 10])).toEqual(
    new Map([
      ['s0', ['s1', 's2', 's3', 's4']],
      ['s1', ['s2', 's3', 's4', 's5']],
      ['s2', ['s3', 's4', 's5']],
      ['s3', ['s4', 's5']],
      ['s4', ['s5']],
      ['s5', []],
    ]),
  );
});

test('on TS, fetches the I-frame after each of them too, and after the one asked', () => {
  expect(fetchAhead({ starts, segments, inits: [] }, [0, 5, 14])).toEqual(
    new Map([
      ['s0', ['s1', 's2', 's3', 's7']],
      ['s2', ['s3', 's7']],
      ['s7', []],
    ]),
  );
});

test('asks once for two times on one I-frame, and for none before the first', () => {
  expect(fetchAhead({ starts, segments, inits: ['init'] }, [-1, 0, 2, 3, 4, 6, 8])).toEqual(
    new Map([
      ['s0', ['s1', 's2', 's3', 's4']],
      ['s1', ['s2', 's3', 's4']],
      ['s2', ['s3', 's4']],
      ['s3', ['s4']],
      ['s4', []],
    ]),
  );
});
