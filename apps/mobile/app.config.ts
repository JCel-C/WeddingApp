import type { ExpoConfig } from 'expo/config'
import product from '@repo/core/product.json'

const config: ExpoConfig = {
  name: product.name,
  slug: 'couple-app',
  version: '0.0.0',
  orientation: 'portrait',
  scheme: 'couple-app',
  userInterfaceStyle: 'light',
  // The browser version exists only for the automated tests.
  platforms: process.env.BUILD_FOR_TESTS ? ['ios', 'android', 'web'] : ['ios', 'android'],
  web: { bundler: 'metro', output: 'single' },
  plugins: ['expo-router'],
  experiments: { typedRoutes: true },
}

export default config
