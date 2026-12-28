import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@repo/database/types'
import { cookies } from 'next/headers'
import { setting } from './settings'

/** Acts as the signed-in person, so Row Level Security applies. */
export async function sessionClient() {
  const store = await cookies()
  return createServerClient<Database>(
    setting('NEXT_PUBLIC_SUPABASE_URL'),
    setting('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll(all) {
          try {
            // Only the server uses the session, so page scripts can't read it.
            for (const { name, value, options } of all) store.set(name, value, { ...options, httpOnly: true })
          } catch {
            // Pages can't write cookies. proxy.ts refreshes the session instead.
          }
        },
      },
    },
  )
}

/** Acts as the holder of an access token. The mobile app calls the API this way. */
export function bearerClient(accessToken: string) {
  return createClient<Database>(
    setting('NEXT_PUBLIC_SUPABASE_URL'),
    setting('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    },
  )
}

/** Bypasses Row Level Security. Check the person's role before using it. */
export function adminClient() {
  return createClient<Database>(setting('NEXT_PUBLIC_SUPABASE_URL'), setting('SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
