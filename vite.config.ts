import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: 'playground',
  publicDir: '../fixtures',
  test: {
    root: '.',
    projects: [
      {
        test: {
          name: 'node',
          include: ['src/**/*.test.ts'],
          exclude: ['src/**/*.browser.test.*'],
        },
      },
      {
        // Tests run from the repo root.
        publicDir: 'fixtures',
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.{ts,tsx}'],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            // The default 414 px would cut off the 640 px canvas.
            viewport: { width: 1280, height: 720 },
            instances: [{ browser: 'chromium' }],
            // No test file name in the path, so all three share one picture.
            expect: {
              toMatchScreenshot: {
                resolveScreenshotPath: ({ root, arg, browserName, platform, ext }) =>
                  `${root}/screenshots/${arg}-${browserName}-${platform}${ext}`,
              },
            },
          },
        },
      },
    ],
  },
});
