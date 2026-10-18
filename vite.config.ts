import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: 'playground',
  publicDir: '../fixtures',
  // Nothing in the playground imports React, only the e2e spec of scrubline/react does. Bundled up
  // front, so the first import doesn't make Vite optimize it and reload the page mid-test.
  optimizeDeps: {
    include: ['react', 'react-dom/client'],
  },
  test: {
    root: '.',
    include: ['src/**/*.test.ts'],
  },
});
