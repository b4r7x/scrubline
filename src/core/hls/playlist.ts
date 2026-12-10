type Playlist =
  | { master: true; playlists: string[]; renditions: string[] }
  | { master: false; segments: string[]; inits: string[]; sequence: number; durations: number[]; live: boolean; byteRanges: boolean };

// The URIs come resolved against base, the URL the playlist was fetched from after redirects.
export function readPlaylist(text: string, base: string): Playlist {
  const master = text.includes('#EXT-X-STREAM-INF');
  const uris: string[] = [];
  const inits: string[] = [];
  const renditions: string[] = [];
  const durations: number[] = [];
  let sequence = 0;
  for (const line of text.split('\n')) {
    if (line.startsWith('#EXTINF:')) {
      durations.push(parseFloat(line.slice('#EXTINF:'.length)));
    } else if (line.startsWith('#EXT-X-MEDIA-SEQUENCE:')) {
      sequence = parseInt(line.slice('#EXT-X-MEDIA-SEQUENCE:'.length), 10);
    }
    const init = line.startsWith('#EXT-X-MAP:');
    const rendition = master && line.startsWith('#EXT-X-MEDIA:');
    const uri = init || rendition || (master && line.startsWith('#EXT-X-I-FRAME-STREAM-INF:')) ? /URI="([^"]+)"/.exec(line)?.[1] : line.trim();
    if (uri && !uri.startsWith('#')) {
      (init ? inits : rendition ? renditions : uris).push(new URL(uri, base).href);
    }
  }
  if (master) {
    return { master, playlists: uris, renditions };
  }
  return {
    master,
    segments: uris,
    inits,
    sequence,
    durations,
    live: !/#EXT-X-ENDLIST|#EXT-X-PLAYLIST-TYPE:VOD/.test(text),
    // The init's BYTERANGE attribute too: fetched whole, it would be the whole file.
    byteRanges: text.includes('BYTERANGE'),
  };
}
