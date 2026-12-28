import 'server-only'
import * as Sentry from '@sentry/nextjs'
import { cleanReport } from '@repo/core'
import { after } from 'next/server'

/** Starts error reports, if this environment has an address to send them to. */
export function startReports() {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NEXT_PUBLIC_APP_ENV,
    // Only what we report ourselves, and only through cleanReport.
    defaultIntegrations: false,
    integrations: [],
    sendClientReports: false,
    beforeSend: (event, hint) =>
      cleanReport(event, hint.originalException, String(event.tags?.route ?? 'other')) as unknown as typeof event,
  })
}

/** `route` is the pattern, such as "/i/[token]", and never the real address. */
export async function reportError(error: unknown, route = 'other') {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return
  Sentry.captureException(error, { tags: { route } })
  await Sentry.flush(2000)
}

/** The same, but after the person has their answer. */
export const reportLater = (error: unknown, route?: string) => after(() => reportError(error, route))
