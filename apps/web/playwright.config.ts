import { defineConfig, devices } from '@playwright/test'

// Not the port used by "pnpm dev", so both can run at once.
const port = 3101

export default defineConfig({
  testDir: './e2e',
  globalTeardown: './e2e/clean-up.ts',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', actionTimeout: 10_000 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `pnpm build && pnpm start --port ${port}`,
      url: `http://localhost:${port}`,
      timeout: 180_000,
      env: { APP_URL: `http://localhost:${port}` },
    },
    {
      // The couple's phone app, drawn in a browser. Real phones never get this version.
      command: 'pnpm --filter @repo/mobile test:serve',
      url: 'http://localhost:3102',
      timeout: 180_000,
      env: { BUILD_FOR_TESTS: '1', EXPO_PUBLIC_API_URL: `http://localhost:${port}` },
    },
  ],
})
