// Each byte range, an init's too, gets a URI of its own: the file's URL with the Range headers to fetch and join as its fragment. Mediabunny would read the file on from the range's start, one range at a time, and prefetch.ts fetches just the range, ahead too. RFC 8216 4.3.3.6: a TS I-frame's range leaves out its file's head (the bytes before its first I-frame, with the tables Mediabunny needs; an EXT-X-MAP has none), so it's joined to the head.
export function readByteRanges(text: string, base: string): { text: string; ranges: Map<string, string[]> } {
  const ranges = new Map<string, string[]>();
  const heads = new Map<string, number>();
  const tsIFrames = text.includes('#EXT-X-I-FRAMES-ONLY') && !text.includes('#EXT-X-MAP:');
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
    if (tsIFrames && !heads.has(href)) {
      heads.set(href, offset);
    }
    const head = heads.get(href) ?? 0;
    const last = offset + length - 1;
    return [at(href, offset === head ? [`bytes=0-${last}`] : [...(head > 0 ? [`bytes=0-${head - 1}`] : []), `bytes=${offset}-${last}`])];
  });
  return { text: lines.join('\n'), ranges };
}

// The I-frame at or before a time, -1 for none. One starting up to 1 ms after it counts: its start and a segment's, each summed from its own playlist's EXTINFs, can differ in a float's last bits.
function entryAt(starts: number[], time: number): number {
  return starts.filter((at) => at <= time + 0.001).length - 1;
}

// A time past an I-frame decodes the start of the frame after it, which its range cuts off, and a time before it loses it: a time asks for the start of the I-frame at or before it, 4 ms in.
export function snap(starts: number[], time: number): number {
  const entry = entryAt(starts, time);
  return entry < 0 ? time : starts[entry] + 0.004;
}

// For each entry asked, the ones to fetch along with it: the next 16 asked (on an edge that waits 1 s a request, 4 took twice as long and 32 gained little in a probe) and, of TS I-frames (no init), the one after each of them and after itself, whose first packet ends its key frame.
export function fetchAhead({ starts, segments, inits }: { starts: number[]; segments: string[]; inits: string[] }, times: number[], iframes: boolean): Map<string, string[]> {
  const asked = [...new Set(times.map((time) => entryAt(starts, time)))].filter((entry) => entry >= 0);
  const withNext = (entry: number) => (iframes && inits.length === 0 ? segments.slice(entry, entry + 2) : [segments[entry]]);
  return new Map(asked.map((entry, j) => [segments[entry], [...new Set([...withNext(entry).slice(1), ...asked.slice(j + 1, j + 17).flatMap(withNext)])]]));
}
