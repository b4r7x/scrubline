import { playwright } from '@vitest/browser-playwright';
import solid from 'vite-plugin-solid';
import { defineConfig } from 'vitest/config';
import { live } from '../fixtures/live.ts';

export default defineConfig({
  base: './',
  plugins: [solid()],
  // One stylesheet, which the build links into 404.html too. A stylesheet that page linked itself would move sections.css ahead of the demo's CSS.
  build: { cssCodeSplit: false, rolldownOptions: { input: ['index.html', '404.html'] } },
  test: {
    projects: [
      { extends: true, test: { name: 'node', include: ['src/**/*.test.ts'], environment: 'node' } },
      {
        extends: true,
        // The demo's tests draw the repo's fixtures; the built site doesn't ship them.
        publicDir: '../fixtures',
        plugins: [live()],
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.tsx'],
          browser: { enabled: true, provider: playwright({ contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }), headless: true, instances: [{ browser: 'chromium' }] },
        },
      },
    ],
  },
});
