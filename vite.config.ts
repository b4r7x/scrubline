import { defineConfig } from 'vite';

export default defineConfig({
  root: 'playground',
  test: {
    root: '.',
    include: ['src/**/*.test.ts'],
  },
});
