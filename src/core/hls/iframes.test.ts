import { expect, test } from 'vitest';
import { fetchAhead, readByteRanges, snap } from './iframes.ts';

const base = 'https://cdn.example/stream/v2/iframes.m3u8';

test("gives each TS I-frame its file's head, the bytes before the file's first I-frame", () => {
  const { text, ranges } = readByteRanges(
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
  const { ranges } = readByteRanges(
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
  const { text, ranges } = readByteRanges(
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

test("gives a full TS playlist's segments their own ranges alone, though the first starts past the file's start", () => {
  const { ranges } = readByteRanges(
    `#EXTM3U
#EXTINF:2,
#EXT-X-BYTERANGE:9212@376
all.ts
#EXTINF:2,
#EXT-X-BYTERANGE:9400
all.ts
#EXT-X-ENDLIST
`,
    base,
  );

  expect([...ranges.values()]).toEqual([['bytes=376-9587'], ['bytes=9588-18987']]);
});

test('asks for a time 4 ms past the start of the I-frame at or before it', () => {
  expect([0, 1.9, 2, 3, 9].map((time) => snap([0, 2, 4], time))).toEqual([0.004, 0.004, 2.004, 2.004, 4.004]);
});

test('leaves a time with no I-frame at or before it as it is', () => {
  expect(snap([0, 2, 4], -1)).toBe(-1);
  expect(snap([], 3)).toBe(3);
});

test('takes the I-frame that starts at a time, though its start sums to a float a bit past it', () => {
  // 1.6 + 1.6 + 1.6 is 4.800000000000001, where a full playlist's one segment of 4.8 gives 4.8.
  expect(snap([0, 1.6, 3.2, 4.800000000000001], 4.8)).toBeCloseTo(4.804, 9);
  expect(snap([0, 1.6, 3.2, 4.800000000000001], 4.79)).toBeCloseTo(3.204, 9);
  // 7200 I-frames of 1.001 s sum 1.2 ns past 2400 segments of 3.003 s, two hours in.
  expect(snap([0, 7207.200000001008], 7207.199999999779)).toBeCloseTo(7207.204, 6);
  expect([...fetchAhead({ starts: [0, 1.6, 3.2, 4.800000000000001], segments: ['s0', 's1', 's2', 's3'], inits: ['init'] }, [4.8], true).keys()]).toEqual(['s3']);
});

const segments = Array.from({ length: 20 }, (_, i) => `s${i}`);
const starts = segments.map((_, i) => 2 * i);

test('fetches the next 16 I-frames asked along with each one asked', () => {
  const next = fetchAhead({ starts, segments, inits: ['init'] }, starts.slice(0, 18), true);

  expect(next.get('s0')).toEqual(segments.slice(1, 17));
  expect(next.get('s1')).toEqual(segments.slice(2, 18));
  expect(next.get('s16')).toEqual(['s17']);
  expect(next.get('s17')).toEqual([]);
});

test('on TS, fetches the I-frame after each of them too, and after the one asked', () => {
  expect(fetchAhead({ starts, segments, inits: [] }, [0, 5, 38], true)).toEqual(
    new Map([
      ['s0', ['s1', 's2', 's3', 's19']],
      ['s2', ['s3', 's19']],
      ['s19', []],
    ]),
  );
});

test('asks once for two times on one I-frame, and for none before the first', () => {
  const next = fetchAhead({ starts, segments, inits: ['init'] }, [-1, 0, 2, 3, ...starts.slice(2, 18)], true);

  expect([...next.keys()]).toEqual(segments.slice(0, 18));
  expect(next.get('s0')).toEqual(segments.slice(1, 17));
});
