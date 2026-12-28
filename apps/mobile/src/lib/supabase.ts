import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Database } from '@repo/database/types'
import { createClient } from '@supabase/supabase-js'
import Constants from 'expo-constants'
import { AppState } from 'react-native'
import { resolveDevUrl } from './dev-url'

const devHost = __DEV__ ? Constants.expoConfig?.hostUri : undefined

// Expo fills these in only when each name is written out in full.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const api = process.env.EXPO_PUBLIC_API_URL
if (!url || !key || !api) throw new Error('Settings are missing. Start the app with "pnpm dev".')

export const databaseUrl = resolveDevUrl(url, devHost)
export const apiUrl = resolveDevUrl(api, devHost)

/** Gives up after 10 seconds, so a bad connection shows an error. */
export const fetchWithTimeout: typeof fetch = async (input, init) => {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 10_000)
  init?.signal?.addEventListener('abort', () => abort.abort())
  try {
    return await fetch(input, { ...init, signal: abort.signal })
  } finally {
    clearTimeout(timer)
  }
}

export const supabase = createClient<Database>(databaseUrl, key, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  // Without retries, a lost connection shows at once. Each screen has "Try again".
  db: { retry: false },
  global: { fetch: fetchWithTimeout },
})

// Timers stop in the background, so refresh the session only while in use.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh()
  else supabase.auth.stopAutoRefresh()
})
