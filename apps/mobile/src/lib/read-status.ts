import { appStatusSchema } from '@repo/core'
import { createClient } from '@supabase/supabase-js'
import Constants from 'expo-constants'
import { resolveDatabaseUrl } from './database-url'

export async function readStatus(): Promise<string> {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('Supabase settings are missing. Start the app with "pnpm dev".')

  const devHost = __DEV__ ? Constants.expoConfig?.hostUri : undefined
  const client = createClient(resolveDatabaseUrl(url, devHost), key, { auth: { persistSession: false } })

  // Give up after 10 seconds, so an unreachable computer shows an error.
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 10_000)
  try {
    const { data, error } = await client.from('app_status').select('message').abortSignal(abort.signal).single()
    if (error) throw new Error(error.message)
    return appStatusSchema.parse(data).message
  } finally {
    clearTimeout(timer)
  }
}
