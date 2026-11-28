// RFC 8216 4.3.3.6: a TS I-frame's range leaves out its file's head, the bytes before the file's first I-frame, where the tables Mediabunny needs are; with an EXT-X-MAP there is none.
// Gives the playlist with each I-frame, and an init in a byte range, at a URI of its own: the file's URL with the Range headers to fetch and join as its fragment.
export function readIFrames(text: string, base: string): { text: string; ranges: Map<string, string[]> } {
  const ranges = new Map<string, string[]>();
  const heads = new Map<string, number>();
  const ts = !text.includes('#EXT-X-MAP:');
  const at = (href: string, parts: string[]) => {
    const uri = `${href}#${parts.join(',')}`;
    ranges.set(uri, parts);
    return uri;
  };
  let range: [number, number] | undefined;
  // A range without an offset starts where the one before it ended.
  let next = 0;
  const lines = text.split('\n').flatMap((line) => {
    if (line.startsWith('#EXT-X-BYTERANGE:')) {
      const [length, offset = next] = line.slice('#EXT-X-BYTERANGE:'.length).split('@').map(Number);
      range = [offset, length];
      next = offset + length;
      return [];
    }
    const map = line.startsWith('#EXT-X-MAP:') && /BYTERANGE="(\d+)(?:@(\d+))?"/.exec(line);
    const mapUri = map && /URI="([^"]+)"/.exec(line)?.[1];
    if (map && mapUri) {
      const offset = Number(map[2] ?? 0);
      return [`#EXT-X-MAP:URI="${at(new URL(mapUri, base).href, [`bytes=${offset}-${offset + Number(map[1]) - 1}`])}"`];
    }
    const uri = line.trim();
    if (range === undefined || uri === '' || uri.startsWith('#')) {
      return [line];
    }
    const href = new URL(uri, base).href;
    const [offset, length] = range;
    range = undefined;
    if (ts && !heads.has(href)) {
      heads.set(href, offset);
    }
    const head = heads.get(href) ?? 0;
    const last = offset + length - 1;
    return [at(href, offset === head ? [`bytes=0-${last}`] : [...(head > 0 ? [`bytes=0-${head - 1}`] : []), `bytes=${offset}-${last}`])];
  });
  return { text: lines.join('\n'), ranges };
}

// A time past an I-frame decodes the start of the frame after it, which its range cuts off, and a time before it loses it: a time asks for the start of the I-frame at or before it, 4 ms in.
export function snap(starts: number[], time: number): number {
  const start = starts.filter((at) => at <= time).at(-1);
  return start === undefined ? time : start + 0.004;
}
