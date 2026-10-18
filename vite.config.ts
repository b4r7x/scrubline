import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: 'playground',
  publicDir: '../fixtures',
  test: {
    root: '.',
    include: ['src/**/*.test.ts', 'playground/**/*.test.ts'],
  },
});
