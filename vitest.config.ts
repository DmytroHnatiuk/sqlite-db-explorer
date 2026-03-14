import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    exclude: [
      'node_modules/**',
      'dist/**',
      'webview/**',
      'src/e2e/**',
    ],
  },
});
