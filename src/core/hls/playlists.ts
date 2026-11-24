import { readPlaylist } from './playlist';

// What the playlists read so far say: which URLs are playlists, what to fetch ahead of each VOD segment, and the version of a VOD.
export function playlists(ahead: number) {
  const listed = new Set<string>();
  const texts: string[] = [];
  let live = false;
  const following = new Map<string, string[]>();
  return {
    read(text: string, base: string): void {
      texts.push(`${base}\n${text}`);
      const playlist = readPlaylist(text, base);
      if (playlist.master) {
        playlist.playlists.forEach((uri) => listed.add(uri));
      } else if (playlist.live) {
        live = true;
      } else if (!playlist.byteRanges) {
        const { segments } = playlist;
        segments.forEach((uri, i) => following.set(uri, segments.slice(i + 1, i + 1 + ahead)));
      }
    },
    isPlaylist: (href: string) => listed.has(href),
    following: (href: string) => following.get(href),
    version: () => (live ? undefined : texts.join('\n')),
  };
}
