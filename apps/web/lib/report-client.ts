import * as Sentry from '@sentry/nextjs'
import { areaOf, cleanReport } from '@repo/core'

export function startReports() {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NEXT_PUBLIC_APP_ENV,
    // Only uncaught errors: no clicks, addresses, sessions or recordings.
    defaultIntegrations: false,
    integrations: [Sentry.globalHandlersIntegration()],
    sendClientReports: false,
    maxBreadcrumbs: 0,
    beforeSend: (event, hint) =>
      cleanReport(event, hint.originalException, areaOf(window.location.pathname)) as unknown as typeof event,
  })
}
