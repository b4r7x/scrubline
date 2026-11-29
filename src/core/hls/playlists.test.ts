import { expect, test } from 'vitest';
import { playlists } from './playlists';

const masterUrl = 'https://cdn.example/stream/master.m3u8';
const audioUrl = 'https://cdn.example/stream/audio/playlist.m3u8';
const segment = (i: number) => `https://cdn.example/stream/audio/s${i}.m4s`;

const master = `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="en",URI="audio/playlist.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=53471,AUDIO="audio"
90p/playlist.m3u8
`;
const vod = `#EXTM3U
#EXT-X-TARGETDURATION:2
#EXTINF:2,
s0.m4s
#EXTINF:2,
s1.m4s
#EXTINF:2,
s2.m4s
#EXTINF:2,
s3.m4s
#EXTINF:2,
s4.m4s
#EXTINF:2,
s5.m4s
#EXT-X-ENDLIST
`;

test('takes what a master lists as playlists', () => {
  const index = playlists(4);
  index.read(master, masterUrl);

  expect(index.isPlaylist('https://cdn.example/stream/audio/playlist.m3u8')).toBe(true);
  expect(index.isPlaylist('https://cdn.example/stream/90p/playlist.m3u8')).toBe(true);
  expect(index.isPlaylist('https://cdn.example/stream/master.m3u8')).toBe(false);
});

test('knows a media playlist it read as a playlist', () => {
  const index = playlists(4);
  index.read(vod, audioUrl);

  expect(index.isPlaylist(audioUrl)).toBe(true);
});

test('has each VOD segment after the first fetch the 3 after it, fewer near the end', () => {
  const index = playlists(3);
  index.read(vod, audioUrl);

  expect(index.following(segment(1))).toEqual([2, 3, 4].map(segment));
  expect(index.following(segment(3))).toEqual([4, 5].map(segment));
  expect(index.following(segment(5))).toEqual([]);
});

test('fetches nothing ahead of the first segment, which may be read alone', () => {
  const index = playlists(4);
  index.read(vod, audioUrl);

  expect(index.following(segment(0))).toEqual([]);
});

test('has no version once a playlist is live, and fetches nothing ahead in it', () => {
  const index = playlists(4);
  index.read(master, masterUrl);
  index.read(vod.replace('#EXT-X-ENDLIST\n', ''), audioUrl);

  expect(index.version()).toBeUndefined();
  expect(index.following(segment(0))).toBeUndefined();
});

test('has no version though the live playlist it read has ended since', () => {
  const index = playlists(4);
  index.read(vod.replace('#EXT-X-ENDLIST\n', ''), audioUrl);
  index.read(vod, audioUrl);

  expect(index.version()).toBeUndefined();
});

test('fetches nothing ahead in byte ranges, but still has a version', () => {
  const index = playlists(4);
  index.read(vod.replace('s0.m4s', '#EXT-X-BYTERANGE:1000@0\ns0.m4s'), audioUrl);

  expect(index.following(segment(0))).toBeUndefined();
  expect(index.version()).toBeDefined();
});

test('gives the playlists read, with where they came from, as the version of a VOD', () => {
  const index = playlists(4);
  index.read(master, masterUrl);
  index.read(vod, audioUrl);

  expect(index.version()).toBe(`${masterUrl}\n${master}\n${audioUrl}\n${vod}`);
});

test('gives the segment starts of the last media playlist read, in byte ranges too', () => {
  const index = playlists(4);
  index.read(master, masterUrl);
  index.read(vod.replace('s0.m4s', '#EXT-X-BYTERANGE:1000@0\ns0.m4s'), audioUrl);

  expect(index.starts()).toEqual([0, 2, 4, 6, 8, 10]);
});

test("doesn't fetch an init whole when it's a byte range of a file", () => {
  const index = playlists(4);
  index.read(vod.replace('#EXTINF', '#EXT-X-MAP:URI="all.mp4",BYTERANGE="720@0"\n#EXTINF'), audioUrl);

  expect(index.following('https://cdn.example/stream/audio/all.mp4')).toBeUndefined();
});

test('hands Mediabunny an I-frame playlist with each I-frame at a URI of its own, and gives its ranges', () => {
  const index = playlists(4);
  const text = index.read('#EXTM3U\n#EXT-X-I-FRAMES-ONLY\n#EXTINF:2,\n#EXT-X-BYTERANGE:9212@376\ns0.ts\n#EXT-X-ENDLIST\n', audioUrl);

  expect(text).toContain('https://cdn.example/stream/audio/s0.ts#bytes=0-9587');
  expect(index.ranges('https://cdn.example/stream/audio/s0.ts#bytes=0-9587')).toEqual(['bytes=0-9587']);
});

test('fetches each I-frame of a live I-frame playlist too, nothing ahead', () => {
  const index = playlists(4);
  index.read('#EXTM3U\n#EXT-X-I-FRAMES-ONLY\n#EXTINF:2,\n#EXT-X-BYTERANGE:9212@376\ns0.ts\n', audioUrl);

  expect(index.following('https://cdn.example/stream/audio/s0.ts#bytes=0-9587')).toEqual([]);
});

test('asks for the times on the I-frame playlist read, though the full one is read after it', () => {
  const index = playlists(4);
  index.read('#EXTM3U\n#EXT-X-I-FRAMES-ONLY\n#EXTINF:4,\n#EXT-X-BYTERANGE:9212@376\ns0.ts\n#EXTINF:4,\n#EXT-X-BYTERANGE:9400@376\ns1.ts\n#EXT-X-ENDLIST\n', audioUrl);
  index.read(vod, audioUrl);

  expect(index.ask([3, 5])).toEqual([0.004, 4.004]);
});

test('asks for the times as they are when no I-frame playlist was read', () => {
  const index = playlists(4);
  index.read(vod, audioUrl);

  expect(index.ask([3, 5])).toEqual([3, 5]);
});

const iframePlaylist = `#EXTM3U
#EXT-X-I-FRAMES-ONLY
#EXT-X-MAP:URI="init.mp4",BYTERANGE="720@0"
${[0, 1, 2, 3, 4, 5].map((i) => `#EXTINF:2,\n#EXT-X-BYTERANGE:9000@0\ns${i}.m4s`).join('\n')}
#EXT-X-ENDLIST
`;
const iframe = (i: number) => `https://cdn.example/stream/audio/s${i}.m4s#bytes=0-8999`;

test('fetches the next I-frames asked along with each one asked, whatever is fetched ahead of a segment', () => {
  const index = playlists(0);
  index.read(iframePlaylist, audioUrl);
  index.ask([0, 4, 8]);

  expect(index.following(iframe(0))).toEqual([iframe(2), iframe(4)]);
});

test("doesn't fetch the next I-frames in the playlist ahead of one", () => {
  const index = playlists(4);
  index.read(iframePlaylist, audioUrl);

  expect(index.following(iframe(1))).toEqual([]);
});

test("fetches an I-frame playlist's init whole when it's a file of its own", () => {
  const index = playlists(4);
  index.read(iframePlaylist.replace(',BYTERANGE="720@0"', ''), audioUrl);

  expect(index.following('https://cdn.example/stream/audio/init.mp4')).toEqual([]);
});
