import { expect, test } from 'vitest';
import { readPlaylist } from './playlist.ts';

const base = 'https://cdn.example/stream/master.m3u8';

test('lists the variants, the video renditions and the I-frame playlists of a master, its audio renditions apart, against where it was fetched from', () => {
  const playlist = readPlaylist(
    `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="en",URI="audio/playlist.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="muxed",NAME="en"
#EXT-X-MEDIA:TYPE=VIDEO,GROUP-ID="angles",NAME="Wide",URI="wide/playlist.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=366352,AUDIO="audio"
360p/playlist.m3u8

#EXT-X-STREAM-INF:BANDWIDTH=53471,AUDIO="audio"
https://other.example/90p.m3u8
#EXT-X-I-FRAME-STREAM-INF:BANDWIDTH=20000,URI="90p/iframes.m3u8"
`,
    base,
  );

  expect(playlist).toEqual({
    master: true,
    playlists: [
      'https://cdn.example/stream/wide/playlist.m3u8',
      'https://cdn.example/stream/360p/playlist.m3u8',
      'https://other.example/90p.m3u8',
      'https://cdn.example/stream/90p/iframes.m3u8',
    ],
    renditions: ['https://cdn.example/stream/audio/playlist.m3u8'],
  });
});

test('gives the segments of a VOD in order and its init segment apart, whatever its line endings', () => {
  const playlist = readPlaylist(
    `#EXTM3U\r
#EXT-X-TARGETDURATION:2\r
#EXT-X-MAP:URI="init_0.mp4"\r
#EXTINF:2.005333,\r
s0.m4s\r
\r
#EXTINF:2.005333,\r
s1.m4s\r
#EXT-X-ENDLIST\r
`,
    'https://cdn.example/stream/audio/playlist.m3u8',
  );

  expect(playlist).toEqual({
    master: false,
    segments: ['https://cdn.example/stream/audio/s0.m4s', 'https://cdn.example/stream/audio/s1.m4s'],
    inits: ['https://cdn.example/stream/audio/init_0.mp4'],
    sequence: 0,
    durations: [2.005333, 2.005333],
    live: false,
    byteRanges: false,
  });
});

test("gives each segment's duration and the media sequence of the first", () => {
  const playlist = readPlaylist(
    `#EXTM3U
#EXT-X-TARGETDURATION:3
#EXT-X-MEDIA-SEQUENCE:7
#EXTINF:2,
s0.m4s
#EXTINF:2.5,title
s1.m4s
#EXTINF:1,
s2.m4s
#EXT-X-ENDLIST
`,
    base,
  );

  expect(playlist).toMatchObject({ master: false, sequence: 7, durations: [2, 2.5, 1] });
});

test('tells a live playlist by its missing end', () => {
  const playlist = readPlaylist(
    `#EXTM3U
#EXT-X-TARGETDURATION:2
#EXTINF:2,
s7.ts
`,
    base,
  );

  expect(playlist).toMatchObject({ master: false, live: true });
});

test('tells a VOD by its playlist type, though it has no end yet', () => {
  const playlist = readPlaylist(
    `#EXTM3U
#EXT-X-TARGETDURATION:2
#EXT-X-PLAYLIST-TYPE:VOD
#EXTINF:2,
s0.ts
`,
    base,
  );

  expect(playlist).toMatchObject({ master: false, live: false });
});

test('tells a playlist whose segments are byte ranges of one file', () => {
  const playlist = readPlaylist(
    `#EXTM3U
#EXT-X-TARGETDURATION:2
#EXTINF:2,
#EXT-X-BYTERANGE:1000@0
all.ts
#EXTINF:2,
#EXT-X-BYTERANGE:1000@1000
all.ts
#EXT-X-ENDLIST
`,
    base,
  );

  expect(playlist).toMatchObject({ master: false, live: false, byteRanges: true });
});

test("tells a playlist in byte ranges by its init segment's too", () => {
  const playlist = readPlaylist(
    `#EXTM3U
#EXT-X-TARGETDURATION:2
#EXT-X-MAP:URI="media.mp4",BYTERANGE="720@0"
#EXTINF:2,
s0.m4s
#EXTINF:2,
s1.m4s
#EXT-X-ENDLIST
`,
    base,
  );

  expect(playlist).toMatchObject({ master: false, live: false, byteRanges: true });
});
