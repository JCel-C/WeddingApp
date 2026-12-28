// Loaded only where reports are switched on, so other visitors don't download it.
if (process.env.NEXT_PUBLIC_SENTRY_DSN) void import('./lib/report-client').then(({ startReports }) => startReports())
