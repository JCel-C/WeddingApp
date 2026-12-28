import { Stack } from 'expo-router'

// Otherwise the router opens the screen with the shortest name.
export const unstable_settings = { initialRouteName: 'sign-in' }

export default function SignedOutLayout() {
  return <Stack screenOptions={{ headerShown: false }} />
}
