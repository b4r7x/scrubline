import { readFileSync } from 'node:fs';
import { playwright } from '@vitest/browser-playwright';
import type { Page, Request } from 'playwright';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import type { BrowserConfigOptions } from 'vitest/node';
import { live } from './fixtures/live.ts';
import { held } from './fixtures/held.ts';

// /joined/<folder>/<file>,<file>,… is those files of fixtures/<folder> as one, from a server that ignores Range: 200 and all of it.
const joined = (): Plugin => ({
  name: 'joined',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [, folder, files] = /^\/joined\/(.+)\/([^/?]+)/.exec(req.url ?? '') ?? [];
      if (!folder) return next();
      res.end(Buffer.concat(files.split(',').map((file) => readFileSync(new URL(`./fixtures/${folder}/${file}`, import.meta.url)))));
    });
  },
});

const fetches = new WeakMap<Page, { since: number; requests: Request[] }>();

declare module 'vitest/browser' {
  interface BrowserCommands {
    recordFetches: () => Promise<void>;
    recordedFetches: () => Promise<string[]>;
    setDeviceScaleFactor: (factor: number) => Promise<void>;
  }
}

const browser = (): BrowserConfigOptions => ({
  enabled: true,
  provider: playwright(),
  headless: true,
  // The default 414 px would cut off the 640 px canvas.
  viewport: { width: 1280, height: 720 },
  instances: [{ browser: 'chromium' }],
  // The page's resource timing misses what a worker fetches, and Playwright sees it.
  commands: {
    recordFetches: ({ page }) => {
      if (!fetches.has(page)) {
        page.on('request', (request) => fetches.get(page)!.requests.push(request));
      }
      fetches.set(page, { since: Date.now(), requests: [] });
    },
    // A request's event can reach Node after a later recordFetches(), so it counts by when the browser sent it. Playwright gives that time with the response: a request without one counts.
    recordedFetches: ({ page }) => {
      const { since, requests } = fetches.get(page)!;
      return requests
        .filter((request) => {
          const { startTime } = request.timing();
          return startTime === 0 || startTime >= since;
        })
        .map((request) => new URL(request.url()).pathname);
    },
    // Like a zoom or a move to another screen. Chromium checks media queries again when the emulated media type changes, not the emulated factor, so the type changes and changes back.
    setDeviceScaleFactor: async ({ page }, deviceScaleFactor: number) => {
      const session = await page.context().newCDPSession(page);
      await session.send('Emulation.setDeviceMetricsOverride', { ...page.viewportSize()!, deviceScaleFactor, mobile: false });
      await session.send('Emulation.setEmulatedMedia', { media: 'screen' });
      await session.send('Emulation.setEmulatedMedia', { media: '' });
    },
  },
  // No test file name in the path, so all three share one picture.
  expect: {
    toMatchScreenshot: {
      resolveScreenshotPath: ({ root, arg, browserName, platform, ext }) =>
        `${root}/screenshots/${arg}-${browserName}-${platform}${ext}`,
    },
  },
});

export default defineConfig({
  root: 'playground',
  publicDir: '../fixtures',
  test: {
    root: '.',
    projects: [
      {
        test: {
          name: 'node',
          include: ['src/**/*.test.ts', 'bench/**/*.test.ts'],
          exclude: ['src/**/*.browser.test.*'],
        },
      },
      {
        // Tests run from the repo root.
        publicDir: 'fixtures',
        plugins: [live(), held(), joined()],
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.{ts,tsx}'],
          exclude: ['src/react-18.browser.test.ts'],
          browser: browser(),
        },
      },
      {
        publicDir: 'fixtures',
        resolve: { alias: { react: 'react-18', 'react-dom': 'react-dom-18' } },
        test: {
          name: 'react 18',
          include: ['src/**/react/*.browser.test.tsx', 'src/react-18.browser.test.ts'],
          browser: browser(),
        },
      },
    ],
  },
});
