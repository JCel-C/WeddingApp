import { defineConfig, devices } from '@playwright/test'

// Not the port used by "pnpm dev", so both can run at once.
const port = 3101

// Error reports go to a recorder inside reports.spec.ts, never to a real service.
const reports = { SENTRY_DSN: 'http://public@localhost:3103/1', APP_ENV: 'test' }
const publicReports = (prefix: string) =>
  Object.fromEntries(Object.entries(reports).map(([name, value]) => [`${prefix}_PUBLIC_${name}`, value]))

export default defineConfig({
  testDir: './e2e',
  // For a whole test, because the longest ones take 30 seconds on a busy computer. Each step still has its own, shorter limit.
  timeout: 60_000,
  // The same as for a click. The first sign-ins reach a server that has only just started.
  expect: { timeout: 10_000 },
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
      env: { APP_URL: `http://localhost:${port}`, ...publicReports('NEXT') },
    },
    {
      // The couple's phone app, drawn in a browser. Real phones never get this version.
      command: 'pnpm --filter @repo/mobile test:serve',
      url: 'http://localhost:3102',
      timeout: 180_000,
      env: { BUILD_FOR_TESTS: '1', EXPO_PUBLIC_API_URL: `http://localhost:${port}`, ...publicReports('EXPO') },
    },
  ],
})
