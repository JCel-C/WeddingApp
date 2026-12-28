import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Keeps the session fresh, because pages can't write cookies themselves.
 * This is not the access check: each page and API route does its own.
 */
export async function proxy(request: NextRequest) {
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
