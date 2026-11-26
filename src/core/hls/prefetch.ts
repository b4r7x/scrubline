import { BufferSource, CustomPathedSource, UrlSource } from 'mediabunny';
import { playlists } from './playlists';

// Mediabunny asks for a segment only once it has read the one before, so each round trip adds up.
const AHEAD = 4;

// Fetches a VOD's segments `ahead` at a time and its init segments whole; live playlists, byte ranges and keys go through UrlSource.
export function prefetchingSource(url: string, ahead = AHEAD): { source: CustomPathedSource; version: () => string | undefined; starts: () => number[] } {
  const index = playlists(ahead);
  const prefetched = new Map<string, Promise<ArrayBuffer>>();

  // Resolves by the page's <base>, as fetch() does; a worker has no document.
  const source = new CustomPathedSource(new URL(url, globalThis.document?.baseURI ?? location.href).href, async ({ path, isRoot }) => {
    const href = new URL(path).href;
    if (isRoot || index.isPlaylist(href)) {
      const response = await fetchOk(href);
      const bytes = await response.arrayBuffer();
      index.read(new TextDecoder().decode(bytes), response.url);
      if (isRoot) {
        source.rootPath = response.url;
      }
      // A PathedSource, so Mediabunny resolves the playlist's URIs against where it was redirected to.
      return new CustomPathedSource(response.url, () => new BufferSource(bytes));
    }
    const following = index.following(href);
    if (following === undefined) {
      return new UrlSource(href);
    }
    for (const next of following) {
      if (!prefetched.has(next)) {
        const bytes = fetchOk(next).then((response) => response.arrayBuffer());
        // It fails for whoever takes it. Once the Input is disposed nobody does, and that's no unhandled rejection.
        bytes.catch(() => {});
        prefetched.set(next, bytes);
      }
    }
    const bytes = prefetched.get(href) ?? fetchOk(href).then((response) => response.arrayBuffer());
    prefetched.delete(href);
    return new BufferSource(await bytes);
  });
  return { source, version: index.version, starts: index.starts };
}

async function fetchOk(href: string): Promise<Response> {
  const response = await fetch(href);
  if (!response.ok) {
    throw new Error(`Error fetching ${href}: ${response.status} ${response.statusText}`);
  }
  return response;
}
