import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run start -- -p 3000',
    url: 'http://127.0.0.1:3000/demo',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      DEMO_ENABLED: 'true',
      NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3000',
    },
  },
});
