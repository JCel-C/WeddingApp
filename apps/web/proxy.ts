import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { addressOf, allowRequest } from './lib/guest-links'

/**
 * Keeps the session fresh, because pages can't write cookies themselves.
 * This is not the access check: each page and API route does its own.
 */
export async function proxy(request: NextRequest) {
  // Guests have no session. The limit is generous, because a whole office can share one address.
  if (request.nextUrl.pathname.startsWith('/i/')) {
    if (await allowRequest('open', addressOf(request.headers), 120)) return NextResponse.next()
    return new NextResponse('Too many requests. Wait a minute, then open the link again.', {
      status: 429,
      headers: { 'Retry-After': '60' },
    })
  }

  let response = NextResponse.next({ request })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(all, headers) {
          for (const { name, value } of all) request.cookies.set(name, value)
          response = NextResponse.next({ request })
          for (const { name, value, options } of all) response.cookies.set(name, value, { ...options, httpOnly: true })
          for (const [name, value] of Object.entries(headers)) response.headers.set(name, value)
        },
      },
    },
  )
  await supabase.auth.getClaims()
  return response
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
