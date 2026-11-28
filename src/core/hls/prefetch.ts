import { BufferSource, CustomPathedSource, UrlSource } from 'mediabunny';
import { playlists } from './playlists';

// Mediabunny asks for a segment only once it has read the one before, so each round trip adds up.
const AHEAD = 4;

// Fetches a VOD's segments `ahead` at a time, its init segments whole, and each I-frame by its byte ranges along with the next ones asked; other live segments, other byte ranges and keys go through UrlSource.
export function prefetchingSource(url: string, ahead = AHEAD): { source: CustomPathedSource; version: () => string | undefined; starts: () => number[]; ask: (times: number[]) => number[] } {
  const index = playlists(ahead);
  const prefetched = new Map<string, Promise<ArrayBuffer>>();

  // An I-frame's byte ranges, joined; anything else whole.
  async function load(href: string): Promise<ArrayBuffer> {
    const ranges = index.ranges(href);
    if (ranges === undefined) {
      return (await fetchOk(href)).arrayBuffer();
    }
    const parts = await Promise.all(ranges.map(async (range) => (await fetchOk(href, { headers: { Range: range } })).arrayBuffer()));
    return new Blob(parts).arrayBuffer();
  }

  // Resolves by the page's <base>, as fetch() does; a worker has no document.
  const source = new CustomPathedSource(new URL(url, globalThis.document?.baseURI ?? location.href).href, async ({ path, isRoot }) => {
    const href = new URL(path).href;
    if (isRoot || index.isPlaylist(href)) {
      const response = await fetchOk(href);
      const text = index.read(await response.text(), response.url);
      if (isRoot) {
        source.rootPath = response.url;
      }
      // A PathedSource, so Mediabunny resolves the playlist's URIs against where it was redirected to.
      return new CustomPathedSource(response.url, () => new BufferSource(new TextEncoder().encode(text)));
    }
    const following = index.following(href);
    if (following === undefined) {
      return new UrlSource(href);
    }
    for (const next of following) {
      if (!prefetched.has(next)) {
        const bytes = load(next);
        // It fails for whoever takes it. Once the Input is disposed nobody does, and that's no unhandled rejection.
        bytes.catch(() => {});
        prefetched.set(next, bytes);
      }
    }
    const bytes = prefetched.get(href) ?? load(href);
    prefetched.delete(href);
    return new BufferSource(await bytes);
  });
  return { source, version: index.version, starts: index.starts, ask: index.ask };
}

async function fetchOk(href: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(href, init);
  if (!response.ok) {
    throw new Error(`Error fetching ${href}: ${response.status} ${response.statusText}`);
  }
  return response;
}
