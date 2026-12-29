import type { ExpoConfig } from 'expo/config'
import product from '@repo/core/product.json'

/** Set by eas.json for builds that people install, and empty for local work. */
const environment = process.env.EXPO_PUBLIC_APP_ENV
const installable = environment === 'staging' || environment === 'alpha'
if (installable) {
  if (!product.appId) throw new Error('Choose the app ID first, in packages/core/product.json. It is hard to change later.')
  for (const name of ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_API_URL']) {
    if (!process.env[name]?.startsWith('https://')) throw new Error(`${name} must be an https address for this build.`)
  }
}
// Its own ID and name, so both can be on one phone.
const isStaging = environment === 'staging'
const appId = isStaging ? `${product.appId}.staging` : product.appId

const config: ExpoConfig = {
  name: isStaging ? `${product.name} (staging)` : product.name,
  slug: 'couple-app',
  version: '0.1.0',
  orientation: 'portrait',
  scheme: 'couple-app',
  userInterfaceStyle: 'light',
  icon: './assets/icon.png',
  // The browser version exists only for the automated tests and the feedback copy.
  platforms: process.env.BUILD_FOR_TESTS ? ['ios', 'android', 'web'] : ['ios', 'android'],
  web: { bundler: 'metro', output: 'single' },
  ios: {
    ...(appId && { bundleIdentifier: appId }),
    // It uses only the phone's own https, which needs no export paperwork.
    config: { usesNonExemptEncryption: false },
  },
  android: {
    ...(appId && { package: appId }),
    adaptiveIcon: { foregroundImage: './assets/icon-android.png', backgroundColor: '#fafaf8' },
    // Keeps the saved sign-in out of the phone's cloud backup.
    allowBackup: false,
    // Libraries ask for these, but the app never uses them.
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ],
  },
  plugins: ['expo-router'],
  // Only the feedback copy has the browser version under a path.
  experiments: { typedRoutes: true, ...(process.env.COUPLE_PATH && { baseUrl: process.env.COUPLE_PATH }) },
}

export default config
