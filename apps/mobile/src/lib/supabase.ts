import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Database } from '@repo/database/types'
import { createClient } from '@supabase/supabase-js'
import Constants from 'expo-constants'
import { AppState } from 'react-native'
import { resolveDatabaseUrl } from './database-url'

const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
if (!url || !key) throw new Error('Supabase settings are missing. Start the app with "pnpm dev".')

/** Gives up after 10 seconds, so a bad connection shows an error. */
const fetchWithTimeout: typeof fetch = async (input, init) => {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 10_000)
  init?.signal?.addEventListener('abort', () => abort.abort())
  try {
    return await fetch(input, { ...init, signal: abort.signal })
  } finally {
    clearTimeout(timer)
  }
}

const devHost = __DEV__ ? Constants.expoConfig?.hostUri : undefined

export const supabase = createClient<Database>(resolveDatabaseUrl(url, devHost), key, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  global: { fetch: fetchWithTimeout },
})

// Timers stop in the background, so refresh the session only while in use.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh()
  else supabase.auth.stopAutoRefresh()
})
