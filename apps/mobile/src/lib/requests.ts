import { apiUrl, fetchWithTimeout, supabase } from './supabase'

/** The phone couldn't reach the server at all. */
export class OfflineError extends Error {
  constructor() {
    super('There’s no connection. Check it and try again.')
  }
}

/** Runs a database read, and tells a lost connection from any other problem. */
export async function read<T>(
  query: PromiseLike<{ data: T; error: null } | { data: null; error: { message: string }; status: number }>,
): Promise<T> {
  const result = await query
  if (!result.error) return result.data
  // Status 0 means that no answer came back.
  if (result.status === 0) throw new OfflineError()
  throw new Error('Something went wrong. Please try again.')
}

type Result = { ok: true; data: Record<string, unknown> } | { ok: false; message: string; offline?: boolean; confirmGuests?: number }

/** Calls the web app's API, which makes every change. Its messages are written for people. */
export async function callApi(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: object): Promise<Result> {
  let response: Response
  try {
    const { data } = await supabase.auth.getSession()
    response = await fetchWithTimeout(`${apiUrl}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        // The API reads a request without this header as one from a web page.
        Authorization: `Bearer ${data.session?.access_token ?? 'signed-out'}`,
      },
      ...(method !== 'GET' && { body: JSON.stringify(body ?? {}) }),
    })
  } catch {
    return { ok: false, message: new OfflineError().message, offline: true }
  }
  const answer = await response.json().catch(() => ({}))
  if (response.ok) return { ok: true, data: answer }
  return {
    ok: false,
    message: answer.error ?? 'Something went wrong. Please try again.',
    confirmGuests: answer.confirm?.guests,
  }
}
