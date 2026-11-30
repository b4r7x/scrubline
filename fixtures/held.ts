import { EventEmitter, once } from 'node:events';
import type { Plugin } from 'vite';

// /held/<id>/<path> serves fixtures/<path> once /held/<id>/release has been asked for. The release is answered with the second path asked for after it that isn't a playlist, or with nothing after 10 s: Mediabunny reads the first segment alone and asks for the next only as the decode goes on.
export function held(): Plugin {
  const released = new Set<string>();
  const events = new EventEmitter();
  return {
    name: 'held',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const [, id, path] = /^\/held\/([^/]+)(\/[^?]*)/.exec(req.url ?? '') ?? [];
        if (!id) return next();
        if (path === '/release') {
          released.add(id);
          events.emit(`release ${id}`);
          const signal = AbortSignal.timeout(10_000);
          const [segment] = await once(events, `segment ${id}`, { signal }).then(() => once(events, `segment ${id}`, { signal })).catch(() => ['']);
          return res.end(segment);
        }
        if (!path.endsWith('.m3u8')) events.emit(`segment ${id}`, path);
        if (!released.has(id)) await once(events, `release ${id}`);
        req.url = path;
        next();
      });
    },
  };
}
