/** The parts of an error report that this file reads. Everything else is dropped. */
interface RawReport {
  event_id?: string
  timestamp?: number
  platform?: string
  environment?: string
  release?: string
  exception?: {
    values?: {
      type?: string
      stacktrace?: { frames?: { filename?: string; function?: string; lineno?: number; colno?: number; in_app?: boolean }[] }
    }[]
  }
}

/** Database codes, such as 23505 or PGRST116, when one of our messages ends in one. */
const databaseCode = /(?:: |error )(PGRST\d{3}|[0-9A-Z]{2}[0-9P]\d{2})$/

function codeOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  const { code, message } = error as { code?: unknown; message?: unknown }
  if (typeof code === 'string' && /^(PGRST\d{3}|[0-9A-Z]{2}[0-9P]\d{2}|E[A-Z]{4,14})$/.test(code)) return code
  return typeof message === 'string' ? message.match(databaseCode)?.[1] : undefined
}

/** Keeps a code file's path. A page's own address is dropped, because a guest link is one. */
function codeFile(filename = ''): string {
  const path = filename.replace(/^[a-z]+:\/\/[^/]*/i, '').replace(/[?#].*$/, '')
  return /\.(?:[cm]?[jt]sx?|bundle|hbc)$/.test(path) ? path : '(page)'
}

/** Which part of the app it was, such as "/i" or "/venue", without anything that names someone. */
export function areaOf(path: string): string {
  return path.match(/^\/(?:api|i|invite|privacy|sign-in|venue)(?=\/|$)/)?.[0] ?? 'other'
}

/**
 * Builds a new error report from only what is known to be safe: the kind of
 * error, a database code and where in the code it happened. The message is
 * dropped, because it can quote a guest's name or answer.
 */
export function cleanReport(report: RawReport, error: unknown, route: string) {
  const plain = (text: string | undefined, otherwise: string) => (text && /^[A-Za-z]\w{0,60}$/.test(text) ? text : otherwise)
  return {
    event_id: report.event_id,
    timestamp: report.timestamp,
    platform: report.platform,
    environment: report.environment,
    release: report.release,
    level: 'error' as const,
    // "never" stops the service from storing the sender's address.
    sdk: { settings: { infer_ip: 'never' as const } },
    tags: { route },
    exception: {
      values: (report.exception?.values ?? []).map(({ type, stacktrace }) => ({
        type: plain(type, 'Error'),
        value: codeOf(error) ?? '(message removed)',
        stacktrace: {
          frames: (stacktrace?.frames ?? []).map((frame) => ({
            filename: codeFile(frame.filename),
            function: frame.function,
            lineno: frame.lineno,
            colno: frame.colno,
            in_app: frame.in_app,
          })),
        },
      })),
    },
  }
}
