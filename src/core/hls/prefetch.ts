import { BufferSource, CustomPathedSource, UrlSource } from 'mediabunny';
import { playlists } from './playlists.ts';

// Fetches a VOD's segments along with the next ones it will read (playlists.ts) and each I-frame along with the next ones asked, a byte range by its Range headers and anything else whole; live segments outside byte ranges, and keys, go through UrlSource.
export function prefetchingSource(url: string): { source: CustomPathedSource; version: () => string | undefined; starts: () => number[]; ask: (times: number[]) => number[] } {
  const index = playlists();
  const prefetched = new Map<string, Promise<ArrayBuffer>>();
  // Each file that answered a range with 200 and all of it, as a server may (RFC 9110 14.2), by URL: its later ranges are cut from that body.
  const wholes = new Map<string, Promise<ArrayBuffer>>();

  // A byte range by its Range headers, joined; anything else whole.
  async function load(href: string): Promise<ArrayBuffer> {
    const ranges = index.ranges(href);
    if (ranges === undefined) {
      return (await fetchOk(href)).arrayBuffer();
    }
    const file = href.split('#')[0];
    const parts = await Promise.all(
      ranges.map(async (range) => {
        let whole = wholes.get(file);
        if (whole === undefined) {
          // Past the HTTP cache: Chromium lets one request at a time per URL through it, so the ranges of one file would wait on each other.
          const response = await fetchOk(href, { headers: { Range: range }, cache: 'no-store' });
          if (response.status === 206) {
            return response.arrayBuffer();
          }
          whole = response.arrayBuffer();
          wholes.set(file, whole);
        }
        const [start, end] = range.slice('bytes='.length).split('-').map(Number);
        return (await whole).slice(start, end + 1);
      }),
    );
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
