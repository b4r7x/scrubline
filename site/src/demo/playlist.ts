// What the demo reads from one playlist: {} for a recording, the variant to read next, or the problem to show.
export function verdict(url: string, status: number, text: string): { next?: string; problem?: string } {
  if (status < 200 || status > 299) return { problem: `The server answered ${status} for ${url}.` };
  if (!text.startsWith('#EXTM3U')) return { problem: `${url} isn't an HLS playlist: it doesn't start with #EXTM3U.` };
  const lines = text.split('\n');
  const variant = lines.findIndex((line) => line.startsWith('#EXT-X-STREAM-INF'));
  if (variant >= 0) return { next: new URL(lines[variant + 1], url).href };
  if (text.includes('#EXT-X-ENDLIST')) return {};
  return { problem: 'This is a live stream: its playlist has no #EXT-X-ENDLIST. scrubline draws recordings only, for now.' };
}
