import { defineConfig } from '@playwright/test';

const external = process.env.BASE_URL;
/** Jalur Chromium lokal bila versi browser bawaan Playwright tidak terpasang. */
const chromiumPath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    baseURL: external ?? 'http://localhost:4321',
    launchOptions: chromiumPath ? { executablePath: chromiumPath } : {},
  },
  webServer: external
    ? undefined
    : { command: 'npm run build && npx astro preview --ignore-lock', url: 'http://localhost:4321', reuseExistingServer: true, timeout: 180_000 },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 375, height: 812 } } },
  ],
});
