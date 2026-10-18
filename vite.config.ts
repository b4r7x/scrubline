import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: 'playground',
  test: {
    root: '.',
    include: ['src/**/*.test.ts', 'playground/**/*.test.ts'],
  },
});
