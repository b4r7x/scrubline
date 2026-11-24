export const KINDS = ['playlists', 'init', 'segments'] as const;

// By name: the streams in streams.json name their init segments "init" and their playlists .m3u8.
export function kind(url: string): (typeof KINDS)[number] {
  const name = new URL(url).pathname.split('/').pop()!;
  return name.endsWith('.m3u8') ? 'playlists' : name.includes('init') ? 'init' : 'segments';
}
