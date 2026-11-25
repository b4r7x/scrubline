type Playlist =
  | { master: true; playlists: string[] }
  | { master: false; segments: string[]; starts: number[]; live: boolean; byteRanges: boolean };

// The URIs come resolved against base, the URL the playlist was fetched from after redirects.
export function readPlaylist(text: string, base: string): Playlist {
  const master = text.includes('#EXT-X-STREAM-INF');
  const uris: string[] = [];
  const starts: number[] = [];
  let start = 0;
  for (const line of text.split('\n')) {
    if (line.startsWith('#EXTINF:')) {
      starts.push(start);
      start += parseFloat(line.slice('#EXTINF:'.length));
    }
    const uri = master && line.startsWith('#EXT-X-MEDIA:') ? /URI="([^"]+)"/.exec(line)?.[1] : line.trim();
    if (uri && !uri.startsWith('#')) {
      uris.push(new URL(uri, base).href);
    }
  }
  if (master) {
    return { master, playlists: uris };
  }
  return {
    master,
    segments: uris,
    starts,
    live: !text.includes('#EXT-X-ENDLIST'),
    byteRanges: text.includes('#EXT-X-BYTERANGE'),
  };
}
