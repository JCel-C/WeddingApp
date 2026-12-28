import 'server-only'
import { NextResponse } from 'next/server'
import type { z } from 'zod'
import { reportLater } from './report'
import { setting } from './settings'
import { bearerClient, sessionClient } from './supabase'

/** An error whose message is safe to show to the person using the app. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Sent along with the message. */
    readonly details: object = {},
  ) {
    super(message)
  }
}

/** Turns errors into responses. Unexpected ones are logged without request data. */
export async function respond(work: () => Promise<object>, status = 200): Promise<NextResponse> {
  try {
    return NextResponse.json(await work(), { status })
  } catch (error) {
    if (error instanceof ApiError) return NextResponse.json({ error: error.message, ...error.details }, { status: error.status })
    console.error('API error:', error instanceof Error ? error.message : 'unknown')
    reportLater(error)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}

export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? 'Some details are not valid.')
  return parsed.data
}

/**
 * Browsers send cookies with requests that other sites start, so a request that
 * relies on them must come from our own pages.
 */
export function requireSameOrigin(request: Request) {
  if (request.headers.get('origin') !== new URL(setting('APP_URL')).origin) {
    throw new ApiError(403, 'This request came from another site.')
  }
}

/** The signed-in person, or null. Supabase confirms that the session is real. */
export async function readUser(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
  if (!token) requireSameOrigin(request)
  const client = token ? bearerClient(token) : await sessionClient()
  const { data } = await (token ? client.auth.getUser(token) : client.auth.getUser())
  return data.user ? { client, user: data.user } : null
}

export async function requireUser(request: Request) {
  const session = await readUser(request)
  if (!session) throw new ApiError(401, 'Please sign in.')
  return session
}
