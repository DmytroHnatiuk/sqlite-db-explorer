// webview/e2e/playwright.config.ts
import { defineConfig } from '@playwright/test';
import { resolve } from 'path';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  timeout: 15000,
  retries: 1,
  use: {
    baseURL: 'http://localhost:5174',
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npx vite --port 5174',
    port: 5174,
    cwd: resolve(__dirname, '..'),  // webview/ root (config is at webview/e2e/)
    reuseExistingServer: !process.env.CI,
    timeout: 10000,
  },
});
