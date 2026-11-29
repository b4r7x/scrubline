import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

// /live/<id>/<path> serves fixtures/<path> as a stream that went live at the id's first request: a media playlist lists the segments started since, and #EXT-X-ENDLIST once it lists them all. An id starting with "s" stays at its first segment; one starting with "w" lists only the last 2.
export function live(): Plugin {
  const started = new Map<string, number>();
  return {
    name: 'live',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const [, id, path] = /^\/live\/([^/]+)(\/[^?]*)/.exec(req.url ?? '') ?? [];
        if (!id) return next();
        if (!started.has(id)) started.set(id, Date.now());
        const text = path.endsWith('.m3u8') ? readFileSync(new URL(`.${path}`, import.meta.url), 'utf8') : '';
        if (!text.includes('#EXTINF')) {
          req.url = path;
          return next();
        }
        const elapsed = id.startsWith('s') ? 0 : (Date.now() - started.get(id)!) / 1000;
        const lines = text.trim().split('\n').filter((line) => line !== '#EXT-X-ENDLIST' && !line.startsWith('#EXT-X-PLAYLIST-TYPE'));
        const first = lines.findIndex((line) => line.startsWith('#EXTINF'));
        const listed: string[] = [];
        let start = 0;
        let i = first;
        for (; i < lines.length && start <= elapsed; i += 2) {
          listed.push(lines[i], lines[i + 1]);
          start += parseFloat(lines[i].slice('#EXTINF:'.length));
        }
        const kept = id.startsWith('w') ? listed.slice(-4) : listed;
        const head = lines.slice(0, first).map((line) => (line.startsWith('#EXT-X-MEDIA-SEQUENCE') ? `#EXT-X-MEDIA-SEQUENCE:${(listed.length - kept.length) / 2}` : line));
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        res.setHeader('Cache-Control', 'no-store');
        res.end([...head, ...kept, ...(i >= lines.length ? ['#EXT-X-ENDLIST'] : []), ''].join('\n'));
      });
    },
  };
}
