import { expect, test } from 'vitest';
import { playlists } from './playlists.ts';

const masterUrl = 'https://cdn.example/stream/master.m3u8';
const audioUrl = 'https://cdn.example/stream/audio/playlist.m3u8';
const videoUrl = 'https://cdn.example/stream/90p/playlist.m3u8';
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
  const index = playlists();
  index.read(master, masterUrl);

  expect(index.isPlaylist('https://cdn.example/stream/audio/playlist.m3u8')).toBe(true);
  expect(index.isPlaylist('https://cdn.example/stream/90p/playlist.m3u8')).toBe(true);
  expect(index.isPlaylist('https://cdn.example/stream/master.m3u8')).toBe(false);
});

test('knows a media playlist it read as a playlist', () => {
  const index = playlists();
  index.read(vod, audioUrl);

  expect(index.isPlaylist(audioUrl)).toBe(true);
});

test('has each VOD segment after the first fetch the 4 after it, fewer near the end', () => {
  const index = playlists();
  index.read(vod, audioUrl);

  expect(index.following(segment(1))).toEqual([2, 3, 4, 5].map(segment));
  expect(index.following(segment(3))).toEqual([4, 5].map(segment));
  expect(index.following(segment(5))).toEqual([]);
});

test('fetches nothing ahead of the first segment, which may be read alone, frames asked or not', () => {
  const index = playlists();
  index.read(vod, audioUrl);
  const read = index.following(segment(0));
  index.ask([0, 2]);

  expect([read, index.following(segment(0))]).toEqual([[], []]);
});

test('fetches the next 4 segments along with each one when a frame is asked in each', () => {
  const index = playlists();
  index.read(vod.replace('#EXT-X-ENDLIST', '#EXTINF:2,\ns6.m4s\n#EXT-X-ENDLIST'), audioUrl);
  index.ask([0, 2, 4, 6, 8, 10, 12]);

  expect(index.following(segment(1))).toEqual([2, 3, 4, 5].map(segment));
});

test('fetches only the next segments asked along with one asked, and nothing along with one not asked, in each variant read', () => {
  const index = playlists();
  index.read(vod, audioUrl);
  index.read(vod, videoUrl);
  index.ask([0, 3, 9]);

  expect([1, 2, 3, 4, 5].map((i) => index.following(segment(i)))).toEqual([[segment(4)], [], [], [], []]);
  expect(index.following(segment(1).replace('audio', '90p'))).toEqual([segment(4).replace('audio', '90p')]);
});

test('has no version once a playlist is live, and fetches nothing ahead in it, frames asked or not', () => {
  const index = playlists();
  index.read(master, masterUrl);
  index.read(vod.replace('#EXT-X-ENDLIST\n', ''), videoUrl);
  index.ask([0, 2, 4]);

  expect(index.version()).toBeUndefined();
  expect([0, 1].map((i) => index.following(`https://cdn.example/stream/90p/s${i}.m4s`))).toEqual([undefined, undefined]);
});

test('has no version though the live playlist it read has ended since', () => {
  const index = playlists();
  index.read(vod.replace('#EXT-X-ENDLIST\n', ''), audioUrl);
  index.read(vod, audioUrl);

  expect(index.version()).toBeUndefined();
});

// The VOD with its init and segments as byte ranges of one file.
const inRanges = vod.replace('#EXTINF', '#EXT-X-MAP:URI="all.mp4",BYTERANGE="720@0"\n#EXTINF').replace(/^s(\d)\.m4s$/gm, (_, i) => `#EXT-X-BYTERANGE:1000@${720 + 1000 * i}\nall.mp4`);
const range = (i: number) => `https://cdn.example/stream/audio/all.mp4#bytes=${720 + 1000 * i}-${1719 + 1000 * i}`;

test('fetches a VOD in byte ranges by each range, the init alone and the 4 after each segment along with it, and still has a version', () => {
  const index = playlists();
  index.read(inRanges, audioUrl);

  expect(index.ranges(range(1))).toEqual(['bytes=1720-2719']);
  expect(index.following(range(1))).toEqual([2, 3, 4, 5].map(range));
  expect(index.following('https://cdn.example/stream/audio/all.mp4#bytes=0-719')).toEqual([]);
  expect(index.version()).toBeDefined();
});

test('gives the playlists read, with where they came from, as the version of a VOD, whichever came first', () => {
  const versions = [[audioUrl, videoUrl], [videoUrl, audioUrl]].map((urls) => {
    const index = playlists();
    index.read(master, masterUrl);
    urls.forEach((url) => index.read(vod, url));
    return index.version();
  });

  expect(versions).toEqual(Array(2).fill(`${videoUrl}\n${vod}\n${audioUrl}\n${vod}\n${masterUrl}\n${master}`));
});

test('gives the segment starts of the last media playlist read, in byte ranges too', () => {
  const index = playlists();
  index.read(master, masterUrl);
  index.read(vod.replace('s0.m4s', '#EXT-X-BYTERANGE:1000@0\ns0.m4s'), videoUrl);

  expect(index.starts()).toEqual([0, 2, 4, 6, 8, 10]);
});

test("keeps the video's starts when an audio rendition is read after it", () => {
  const index = playlists();
  index.read(master, masterUrl);
  index.read(vod, videoUrl);
  index.read(vod.replaceAll('#EXTINF:2,', '#EXTINF:2.005,'), audioUrl);

  expect(index.starts()).toEqual([0, 2, 4, 6, 8, 10]);
});

const live = (sequence: number) => `#EXTM3U
#EXT-X-TARGETDURATION:2
#EXT-X-MEDIA-SEQUENCE:${sequence}
#EXTINF:2,
s${sequence}.m4s
#EXTINF:2,
s${sequence + 1}.m4s
`;

test("places a sliding live playlist's segments where it first read them", () => {
  const index = playlists();
  const reload = (sequence: number) => {
    index.read(live(sequence), audioUrl);
    return index.starts();
  };

  expect([reload(0), reload(1), reload(4)]).toEqual([[0, 2], [2, 4], [8, 10]]);
});

test('keeps the start of a segment read before, whatever the durations', () => {
  const index = playlists();
  index.read('#EXTM3U\n#EXT-X-TARGETDURATION:3\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:2,\ns0.m4s\n#EXTINF:3,\ns1.m4s\n#EXTINF:1,\ns2.m4s\n', audioUrl);
  const first = index.starts();
  index.read('#EXTM3U\n#EXT-X-TARGETDURATION:3\n#EXT-X-MEDIA-SEQUENCE:1\n#EXTINF:3,\ns1.m4s\n#EXTINF:1,\ns2.m4s\n#EXTINF:2,\ns3.m4s\n', audioUrl);

  expect([first, index.starts()]).toEqual([[0, 2, 5], [2, 5, 6]]);
});

test('places the segment after every one read at the end of the last one', () => {
  const index = playlists();
  index.read('#EXTM3U\n#EXT-X-TARGETDURATION:3\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3,\ns0.m4s\n#EXTINF:1,\ns1.m4s\n', audioUrl);
  index.read('#EXTM3U\n#EXT-X-TARGETDURATION:3\n#EXT-X-MEDIA-SEQUENCE:2\n#EXTINF:2,\ns2.m4s\n', audioUrl);

  expect(index.starts()).toEqual([4]);
});

test('places a live playlist that listed nothing yet from 0', () => {
  const index = playlists();
  index.read('#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXT-X-MEDIA-SEQUENCE:3\n', audioUrl);
  index.read(live(3), audioUrl);

  expect(index.starts()).toEqual([0, 2]);
});

test('places each playlist from 0 on its first read, whatever another one listed', () => {
  const index = playlists();
  index.read(live(0), 'https://cdn.example/stream/90p/playlist.m3u8');
  index.read(live(4), audioUrl);

  expect(index.starts()).toEqual([0, 2]);
});

test("keeps the full playlist's starts when an I-frame playlist is read after it", () => {
  const index = playlists();
  index.read(vod.replace('#EXTINF:2,\ns3.m4s\n#EXTINF:2,\ns4.m4s\n#EXTINF:2,\ns5.m4s\n', ''), audioUrl);
  index.read('#EXTM3U\n#EXT-X-I-FRAMES-ONLY\n#EXTINF:1,\n#EXT-X-BYTERANGE:9212@376\ns0.ts\n#EXTINF:3,\n#EXT-X-BYTERANGE:9212@376\ns1.ts\n#EXTINF:2,\n#EXT-X-BYTERANGE:9212@376\ns2.ts\n#EXT-X-ENDLIST\n', 'https://cdn.example/stream/90p/iframes.m3u8');

  expect(index.starts()).toEqual([0, 2, 4]);
});

test("gives the last I-frame playlist's starts when no full one was read", () => {
  const index = playlists();
  const iframes = (sequence: number) => live(sequence).replace('#EXTM3U', '#EXTM3U\n#EXT-X-I-FRAMES-ONLY');
  index.read(iframes(0), audioUrl);
  index.read(iframes(1), audioUrl);

  expect(index.starts()).toEqual([2, 4]);
});

test('hands Mediabunny an I-frame playlist with each I-frame at a URI of its own, and gives its ranges', () => {
  const index = playlists();
  const text = index.read('#EXTM3U\n#EXT-X-I-FRAMES-ONLY\n#EXTINF:2,\n#EXT-X-BYTERANGE:9212@376\ns0.ts\n#EXT-X-ENDLIST\n', audioUrl);

  expect(text).toContain('https://cdn.example/stream/audio/s0.ts#bytes=0-9587');
  expect(index.ranges('https://cdn.example/stream/audio/s0.ts#bytes=0-9587')).toEqual(['bytes=0-9587']);
});

test('fetches each byte range of a live playlist by its range too, nothing ahead', () => {
  const index = playlists();
  index.read(inRanges.replace('#EXT-X-ENDLIST\n', ''), audioUrl);

  expect(index.following(range(1))).toEqual([]);
});

test('asks for the times on the I-frame playlist read, though the full one is read after it', () => {
  const index = playlists();
  index.read('#EXTM3U\n#EXT-X-I-FRAMES-ONLY\n#EXTINF:4,\n#EXT-X-BYTERANGE:9212@376\ns0.ts\n#EXTINF:4,\n#EXT-X-BYTERANGE:9400@376\ns1.ts\n#EXT-X-ENDLIST\n', audioUrl);
  index.read(vod, audioUrl);

  expect(index.ask([3, 5])).toEqual([0.004, 4.004]);
});

test('asks for the times as they are when no I-frame playlist was read, in byte ranges too', () => {
  const index = playlists();
  index.read(inRanges, audioUrl);

  expect(index.ask([3, 5])).toEqual([3, 5]);
});

const iframePlaylist = `#EXTM3U
#EXT-X-I-FRAMES-ONLY
#EXT-X-MAP:URI="init.mp4",BYTERANGE="720@0"
${[0, 1, 2, 3, 4, 5].map((i) => `#EXTINF:2,\n#EXT-X-BYTERANGE:9000@0\ns${i}.m4s`).join('\n')}
#EXT-X-ENDLIST
`;
const iframe = (i: number) => `https://cdn.example/stream/audio/s${i}.m4s#bytes=0-8999`;

test('fetches the next I-frames asked along with each one asked, in each I-frame playlist read', () => {
  const index = playlists();
  index.read(iframePlaylist, audioUrl);
  index.read(iframePlaylist, videoUrl);
  index.ask([0, 4, 8]);

  expect(index.following(iframe(0))).toEqual([iframe(2), iframe(4)]);
  expect(index.following(iframe(0).replace('audio', '90p'))).toEqual([iframe(2), iframe(4)].map((uri) => uri.replace('audio', '90p')));
});

test("doesn't fetch the next I-frames in the playlist ahead of one", () => {
  const index = playlists();
  index.read(iframePlaylist, audioUrl);

  expect(index.following(iframe(1))).toEqual([]);
});

test("fetches an I-frame playlist's init whole when it's a file of its own", () => {
  const index = playlists();
  index.read(iframePlaylist.replace(',BYTERANGE="720@0"', ''), audioUrl);

  expect(index.following('https://cdn.example/stream/audio/init.mp4')).toEqual([]);
});
