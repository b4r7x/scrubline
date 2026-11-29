import { fetchAhead, readIFrames, snap } from './iframes';
import { readPlaylist } from './playlist';

// What the playlists read so far say: which URLs are playlists, what to fetch ahead of each VOD segment, init and asked I-frame, the byte ranges of each I-frame, the segment starts of the last media playlist read, the times to ask for on the I-frame playlist read, and the version of a VOD.
export function playlists(ahead: number) {
  const listed = new Set<string>();
  let texts: string[] | undefined = [];
  const following = new Map<string, string[]>();
  const ranges = new Map<string, string[]>();
  let starts: number[] = [];
  let iframePlaylist: { starts: number[]; segments: string[]; inits: string[] } = { starts: [], segments: [], inits: [] };
  return {
    // Gives the text for Mediabunny: an I-frame playlist's copy from iframes.ts, any other as it is.
    read(text: string, base: string): string {
      const iframes = text.includes('#EXT-X-I-FRAMES-ONLY') ? readIFrames(text, base) : undefined;
      iframes?.ranges.forEach((parts, uri) => {
        ranges.set(uri, parts);
        following.set(uri, []);
      });
      const body = iframes?.text ?? text;
      const playlist = readPlaylist(body, base);
      if (playlist.master) {
        playlist.playlists.forEach((uri) => listed.add(uri));
      } else {
        // Mediabunny reloads a live media playlist from its own URL, the root's too.
        listed.add(base);
        starts = playlist.starts;
        if (iframes) {
          iframePlaylist = playlist;
        }
        if (playlist.live) {
          // A live playlist has no version, so its reloads keep no text.
          texts = undefined;
        } else if (!playlist.byteRanges) {
          const { segments } = playlist;
          // The first segment fetches nothing ahead: Mediabunny reads a video's first one alone, to place 0. An I-frame fetches the next ones asked for (ask), not the next in the playlist.
          segments.forEach((uri, i) => following.set(uri, i === 0 || iframes ? [] : segments.slice(i + 1, i + 1 + ahead)));
          // Whole, as a player fetches it: Google's edge cache doesn't store a Range read, so an init read only in ranges misses for every viewer.
          playlist.inits.forEach((uri) => following.set(uri, []));
        }
      }
      texts?.push(`${base}\n${text}`);
      return body;
    },
    isPlaylist: (href: string) => listed.has(href),
    following: (href: string) => following.get(href),
    ranges: (href: string) => ranges.get(href),
    starts: () => starts,
    // The times to ask Mediabunny for on the I-frame playlist read, any other time as it is; each I-frame asked fetches the next asked along with it.
    ask(times: number[]): number[] {
      fetchAhead(iframePlaylist, times).forEach((next, uri) => following.set(uri, next));
      return times.map((time) => snap(iframePlaylist.starts, time));
    },
    version: () => texts?.join('\n'),
  };
}
