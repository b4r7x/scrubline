import { onTestFinished } from 'vitest';

// Serves each playlist as `change` rewrites it, or as it is where `change` returns undefined, until the test ends.
export function rewrite(change: (text: string, url: string) => string | undefined): void {
  const realFetch = window.fetch;
  onTestFinished(() => {
    window.fetch = realFetch;
  });
  window.fetch = async (input, init) => {
    const response = await realFetch(input, init);
    const text = response.url.endsWith('.m3u8') ? change(await response.clone().text(), response.url) : undefined;
    if (text === undefined) {
      return response;
    }
    // prefetch.ts resolves the playlist's URIs against it, and a new Response has none.
    return Object.defineProperty(new Response(text), 'url', { value: response.url });
  };
}
