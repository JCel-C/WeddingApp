import { cleanReport } from '@repo/core'
import * as Sentry from '@sentry/react-native'

/** Starts error reports, if this build has an address to send them to. */
export function startReports() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN
  if (!dsn) return
  Sentry.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_APP_ENV,
    // Reports made by the phone's own code would skip cleanReport, so they stay off.
    enableNative: false,
    enableAutoSessionTracking: false,
    // Only uncaught errors: no taps, addresses or device details.
    defaultIntegrations: false,
    integrations: [Sentry.reactNativeErrorHandlersIntegration()],
    sendClientReports: false,
    maxBreadcrumbs: 0,
    beforeSend: (event, hint) => cleanReport(event, hint.originalException, 'app') as unknown as typeof event,
  })
}
