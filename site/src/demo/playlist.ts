// The problem the demo shows instead of drawing a fetched playlist, or undefined.
export function verdict(url: string, status: number, text: string): string | undefined {
  if (status < 200 || status > 299) return `The server answered ${status} for ${url}.`;
  if (!text.startsWith('#EXTM3U')) return `${url} isn't an HLS playlist: it doesn't start with #EXTM3U.`;
}
