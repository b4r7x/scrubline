import { BufferSource, CustomPathedSource, UrlSource } from 'mediabunny';

// Mediabunny asks for a segment only once it has read the one before, so each round trip adds up.
const AHEAD = 4;

// Fetches the segments of a VOD playlist AHEAD at a time. Live playlists, byte ranges, init segments and keys
// go through UrlSource, as Mediabunny would fetch them itself. version() gives the playlists read so far,
// or undefined when one of them is live.
export function prefetchingSource(url: string): { source: CustomPathedSource; version: () => string | undefined } {
  const playlists = new Set<string>();
  const read: string[] = [];
  let live = false;
  const ahead = new Map<string, string[]>();
  const prefetched = new Map<string, Promise<ArrayBuffer>>();

  function parse(text: string, base: string): void {
    read.push(`${base}\n${text}`);
    const master = text.includes('#EXT-X-STREAM-INF');
    const uris: string[] = [];
    for (const line of text.split('\n')) {
      const uri = master && line.startsWith('#EXT-X-MEDIA:') ? /URI="([^"]+)"/.exec(line)?.[1] : line.trim();
      if (uri && !uri.startsWith('#')) {
        uris.push(new URL(uri, base).href);
      }
    }
    if (master) {
      for (const uri of uris) {
        playlists.add(uri);
      }
    } else if (!text.includes('#EXT-X-ENDLIST')) {
      live = true;
    } else if (!text.includes('#EXT-X-BYTERANGE')) {
      uris.forEach((uri, i) => ahead.set(uri, uris.slice(i + 1, i + 1 + AHEAD)));
    }
  }

  const source = new CustomPathedSource(new URL(url, location.href).href, async ({ path, isRoot }) => {
    const href = new URL(path).href;
    if (isRoot || playlists.has(href)) {
      const response = await fetchOk(href);
      const bytes = await response.arrayBuffer();
      parse(new TextDecoder().decode(bytes), response.url);
      if (isRoot) {
        source.rootPath = response.url;
      }
      // A PathedSource, so Mediabunny resolves the playlist's URIs against where it was redirected to.
      return new CustomPathedSource(response.url, () => new BufferSource(bytes));
    }
    const following = ahead.get(href);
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
  return { source, version: () => (live ? undefined : read.join('\n')) };
}

async function fetchOk(href: string): Promise<Response> {
  const response = await fetch(href);
  if (!response.ok) {
    throw new Error(`Error fetching ${href}: ${response.status} ${response.statusText}`);
  }
  return response;
}
