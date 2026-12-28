import type { Instrumentation } from 'next'

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') (await import('./lib/report')).startReports()
}

/** Errors in pages. API routes report theirs in `respond`. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, { routePath }) => {
  if (process.env.NEXT_RUNTIME === 'nodejs') await (await import('./lib/report')).reportError(error, routePath)
}
