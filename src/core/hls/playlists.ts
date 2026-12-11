import { fetchAhead, readIFrames, snap } from './iframes.ts';
import { readPlaylist } from './playlist.ts';

// Mediabunny asks for a segment only once it has read the one before, so each round trip adds up.
const AHEAD = 4;

export function playlists() {
  const listed = new Set<string>();
  const renditions = new Set<string>();
  let texts: string[] | undefined = [];
  const following = new Map<string, string[]>();
  const ranges = new Map<string, string[]>();
  // Each playlist URL's last read that listed segments, with where each of them starts on the stream's clock.
  const placed = new Map<string, { sequence: number; starts: number[]; durations: number[] }>();
  let full: { starts: number[]; segments: string[]; inits: string[] } | undefined;
  let iframePlaylist: { starts: number[]; segments: string[]; inits: string[] } = { starts: [], segments: [], inits: [] };
  // Every full and I-frame playlist read, by URL: without CODECS in the master Mediabunny reads each variant, and the last to answer needn't be the one it decodes.
  const fulls = new Map<string, typeof iframePlaylist>();
  const iframePlaylists = new Map<string, typeof iframePlaylist>();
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
          iframePlaylists.set(base, iframePlaylist);
        } else if (!renditions.has(base)) {
          // An audio rendition's segments needn't start where the video's do.
          full = { starts: segmentStarts, segments: playlist.segments, inits: playlist.inits };
          fulls.set(base, full);
        }
        if (playlist.live) {
          // A live playlist has no version, so its reloads keep no text.
          texts = undefined;
        } else if (!playlist.byteRanges) {
          const { segments } = playlist;
          // The first segment fetches nothing ahead: Mediabunny reads a video's first one alone, to place 0, I-frames or not. Frames fetch the next ones asked for instead (ask), and an I-frame nothing until then.
          segments.forEach((uri, i) => following.set(uri, i === 0 || iframes ? [] : segments.slice(i + 1, i + 1 + AHEAD)));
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
    starts: () => full?.starts ?? iframePlaylist.starts,
    // The times to ask Mediabunny for on the I-frame playlist read, any other time as it is. Frames can be segments apart, so each I-frame or segment asked fetches the next asked along with it, and a segment not asked nothing.
    ask(times: number[]): number[] {
      iframePlaylists.forEach((iframes) => fetchAhead(iframes, times, true).forEach((next, uri) => following.set(uri, next)));
      for (const video of fulls.values()) {
        const next = fetchAhead(video, times, false);
        // AHEAD of them, as when Mediabunny reads every segment: the 16 were measured on I-frames, not on whole segments. Past the first, which still fetches nothing ahead; a live segment or a byte range isn't fetched ahead at all.
        video.segments.slice(1).filter((uri) => following.has(uri)).forEach((uri) => following.set(uri, next.get(uri)?.slice(0, AHEAD) ?? []));
      }
      return times.map((time) => snap(iframePlaylist.starts, time));
    },
    version: () => texts?.sort().join('\n'),
  };
}
