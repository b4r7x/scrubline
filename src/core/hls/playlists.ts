import { fetchAhead, readIFrames, snap } from './iframes';
import { readPlaylist } from './playlist';

// What the playlists read so far say: which URLs are playlists, what to fetch ahead of each VOD segment, init and asked I-frame, the byte ranges of each I-frame, where each segment listed starts on the stream's clock, by media sequence across a live playlist's reloads, and the starts of the last full media playlist read that no master lists as a rendition, the times to ask for on the I-frame playlist read, and the version of a VOD.
export function playlists(ahead: number) {
  const listed = new Set<string>();
  const renditions = new Set<string>();
  let texts: string[] | undefined = [];
  const following = new Map<string, string[]>();
  const ranges = new Map<string, string[]>();
  // Each playlist URL's last read that listed segments, with where each of them starts on the stream's clock.
  const placed = new Map<string, { sequence: number; starts: number[]; durations: number[] }>();
  let starts: number[] | undefined;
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
        [...playlist.playlists, ...playlist.renditions].forEach((uri) => listed.add(uri));
        playlist.renditions.forEach((uri) => renditions.add(uri));
      } else {
        // Mediabunny reloads a live media playlist from its own URL, the root's too.
        listed.add(base);
        const last = placed.get(base);
        const offset = last ? playlist.sequence - last.sequence : 0;
        // A segment read before keeps its start; one past them all is placed as Mediabunny places it, one last duration per sequence number in between.
        let start = !last
          ? 0
          : offset < last.starts.length
            ? last.starts[offset]
            : last.starts[last.starts.length - 1] + (offset - last.starts.length + 1) * last.durations[last.durations.length - 1];
        const segmentStarts = playlist.durations.map((duration) => {
          const at = start;
          start += duration;
          return at;
        });
        if (segmentStarts.length > 0) {
          placed.set(base, { sequence: playlist.sequence, starts: segmentStarts, durations: playlist.durations });
        }
        if (iframes) {
          iframePlaylist = { starts: segmentStarts, segments: playlist.segments, inits: playlist.inits };
        } else if (!renditions.has(base)) {
          // An audio rendition's segments needn't start where the video's do.
          starts = segmentStarts;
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
    starts: () => starts ?? iframePlaylist.starts,
    // The times to ask Mediabunny for on the I-frame playlist read, any other time as it is; each I-frame asked fetches the next asked along with it.
    ask(times: number[]): number[] {
      fetchAhead(iframePlaylist, times).forEach((next, uri) => following.set(uri, next));
      return times.map((time) => snap(iframePlaylist.starts, time));
    },
    version: () => texts?.sort().join('\n'),
  };
}
