import { onTestFinished } from 'vitest';
import { rewrite } from './rewrite.fixture.ts';

// The last I-frame of each is 1.96 s, so an I-frame playlist's duration (5.96) isn't its full video's (6).
const iframe = (range: string, file: string, duration = 2) => `#EXTINF:${duration},\n#EXT-X-BYTERANGE:${range}\n${file}`;
const playlists: Record<string, string[]> = {
  // TS, its three segments served as one file, so two of its I-frames sit mid-file, past the file's tables, as Apple's do.
  '/sine/muxed/90p/iframes.m3u8': [564, 33464, 70500].map((offset, i) => iframe(`18800@${offset}`, 'all.ts', i === 2 ? 1.96 : 2)),
  // fMP4, its init a byte range too; each segment starts with its key frame and stands whole for it.
  '/sine/separate/90p/iframes.m3u8': ['#EXT-X-MAP:URI="init_3.mp4",BYTERANGE="845@0"', iframe('9870@0', 's0.m4s'), iframe('12773@0', 's1.m4s'), iframe('13392@0', 's2.m4s', 1.96)],
};

// The muxed and separate masters also list a cheaper I-frame playlist of their 90p video.
export function withIFrames(): void {
  rewrite((text, url) => {
    const { pathname } = new URL(url);
    if (pathname === '/sine/muxed/master.m3u8' || pathname === '/sine/separate/master.m3u8') {
      return `${text}\n#EXT-X-I-FRAME-STREAM-INF:BANDWIDTH=20000,RESOLUTION=160x90,CODECS="avc1.64000b",URI="90p/iframes.m3u8"\n`;
    }
    return pathname in playlists ? ['#EXTM3U', '#EXT-X-VERSION:7', '#EXT-X-TARGETDURATION:2', '#EXT-X-PLAYLIST-TYPE:VOD', '#EXT-X-I-FRAMES-ONLY', ...playlists[pathname], '#EXT-X-ENDLIST', ''].join('\n') : undefined;
  });
  const realFetch = window.fetch;
  onTestFinished(() => {
    window.fetch = realFetch;
  });
  window.fetch = async (input, init) => {
    if (!String(input).includes('/sine/muxed/90p/all.ts')) {
      return realFetch(input, init);
    }
    const all = new Blob(await Promise.all(['s0.ts', 's1.ts', 's2.ts'].map(async (file) => (await realFetch(`/sine/muxed/90p/${file}`)).blob())));
    const [, from, to] = /bytes=(\d+)-(\d*)/.exec(new Headers(init?.headers).get('Range')!)!;
    return new Response(all.slice(Number(from), to === '' ? all.size : Number(to) + 1), { status: 206 });
  };
}
