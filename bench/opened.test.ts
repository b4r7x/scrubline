import { expect, test } from 'vitest';
import { opened } from './opened';

test('reads the URLs ffmpeg opened, in order', () => {
  const log = `[hls @ 0x148705da0] HLS request for url 'http://localhost:8765/sine/separate/audio/init_0.mp4', offset 0, playlist 0
[hls @ 0x148705da0] Opening 'http://localhost:8765/sine/separate/audio/init_0.mp4' for reading
[hls @ 0x148705da0] HLS request for url 'http://localhost:8765/sine/separate/audio/s0.m4s', offset 0, playlist 0
[hls @ 0x148705da0] Opening 'http://localhost:8765/sine/separate/audio/s0.m4s' for reading
[hls @ 0x148705da0] HLS request for url 'http://localhost:8765/sine/separate/audio/s1.m4s', offset 0, playlist 0
[hls @ 0x148705da0] Opening 'http://localhost:8765/sine/separate/audio/s1.m4s' for reading
[hls @ 0x148705da0] HLS request for url 'http://localhost:8765/sine/separate/audio/s2.m4s', offset 0, playlist 0
[hls @ 0x148705da0] Opening 'http://localhost:8765/sine/separate/audio/s2.m4s' for reading
[hls @ 0x148705da0] HLS request for url 'http://localhost:8765/sine/separate/audio/s3.m4s', offset 0, playlist 0
[hls @ 0x148705da0] Opening 'http://localhost:8765/sine/separate/audio/s3.m4s' for reading`;

  expect(opened(log)).toEqual([
    'http://localhost:8765/sine/separate/audio/init_0.mp4',
    'http://localhost:8765/sine/separate/audio/s0.m4s',
    'http://localhost:8765/sine/separate/audio/s1.m4s',
    'http://localhost:8765/sine/separate/audio/s2.m4s',
    'http://localhost:8765/sine/separate/audio/s3.m4s',
  ]);
  const again = "[http @ 0x140012000] Opening 'http://localhost:8765/sine/muxed/90p/s2.ts' for reading";
  expect(opened(`${again}\n${again}`)).toEqual(['http://localhost:8765/sine/muxed/90p/s2.ts', 'http://localhost:8765/sine/muxed/90p/s2.ts']);
});

test('reads nothing from a log that opened nothing', () => {
  expect(opened("[hls @ 0x1] Skip ('#EXT-X-VERSION:7')\n")).toEqual([]);
});
