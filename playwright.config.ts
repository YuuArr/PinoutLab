import { defineConfig } from '@playwright/test';

const external = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: external ?? 'http://localhost:4321' },
  webServer: external
    ? undefined
    : { command: 'npm run build && npm run preview', url: 'http://localhost:4321', reuseExistingServer: true, timeout: 180_000 },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 375, height: 812 } } },
  ],
});
