import type { ExpoConfig } from 'expo/config'
import product from '@repo/core/product.json'

const config: ExpoConfig = {
  name: product.name,
  slug: 'couple-app',
  version: '0.0.0',
  orientation: 'portrait',
  scheme: 'couple-app',
  userInterfaceStyle: 'light',
  platforms: ['ios', 'android'],
  plugins: ['expo-router'],
  experiments: { typedRoutes: true },
}

export default config
