type Playlist =
  | { master: true; playlists: string[] }
  | { master: false; segments: string[]; inits: string[]; starts: number[]; live: boolean; byteRanges: boolean };

// The URIs come resolved against base, the URL the playlist was fetched from after redirects.
export function readPlaylist(text: string, base: string): Playlist {
  const master = text.includes('#EXT-X-STREAM-INF');
  const uris: string[] = [];
  const inits: string[] = [];
  const starts: number[] = [];
  let start = 0;
  for (const line of text.split('\n')) {
    if (line.startsWith('#EXTINF:')) {
      starts.push(start);
      start += parseFloat(line.slice('#EXTINF:'.length));
    }
    const init = line.startsWith('#EXT-X-MAP:');
    const uri = init || (master && /^#EXT-X-(MEDIA|I-FRAME-STREAM-INF):/.test(line)) ? /URI="([^"]+)"/.exec(line)?.[1] : line.trim();
    if (uri && !uri.startsWith('#')) {
      (init ? inits : uris).push(new URL(uri, base).href);
    }
  }
  if (master) {
    return { master, playlists: uris };
  }
  return {
    master,
    segments: uris,
    inits,
    starts,
    live: !text.includes('#EXT-X-ENDLIST'),
    // The init's BYTERANGE attribute too: fetched whole, it would be the whole file.
    byteRanges: text.includes('BYTERANGE'),
  };
}
