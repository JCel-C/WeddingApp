import { Lora_400Regular } from '@expo-google-fonts/lora/400Regular'
import { Lora_600SemiBold } from '@expo-google-fonts/lora/600SemiBold'
import { Montserrat_400Regular } from '@expo-google-fonts/montserrat/400Regular'
import { Montserrat_600SemiBold } from '@expo-google-fonts/montserrat/600SemiBold'
import { NunitoSans_300Light } from '@expo-google-fonts/nunito-sans/300Light'
import { NunitoSans_400Regular } from '@expo-google-fonts/nunito-sans/400Regular'
import { NunitoSans_600SemiBold } from '@expo-google-fonts/nunito-sans/600SemiBold'
import { PlayfairDisplay_400Regular } from '@expo-google-fonts/playfair-display/400Regular'
import { PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display/600SemiBold'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { startReports } from '../lib/reports'
import { SessionProvider, useSession } from '../lib/session'

startReports()

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.fill}>
      <SessionProvider>
        <StatusBar style="dark" />
        <Screens />
      </SessionProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({ fill: { flex: 1 } })

function Screens() {
  const session = useSession()
  const [fontsLoaded, fontProblem] = useFonts({
    Lora_400Regular,
    Lora_600SemiBold,
    Montserrat_400Regular,
    Montserrat_600SemiBold,
    NunitoSans_300Light,
    NunitoSans_400Regular,
    NunitoSans_600SemiBold,
    PlayfairDisplay_400Regular,
    PlayfairDisplay_600SemiBold,
  })
  // Without its fonts the app still works, in the phone's own font.
  if (session === undefined || (!fontsLoaded && !fontProblem)) return null

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={session !== null}>
        {/* Keyed, so nothing is left over from the person who signed out. */}
        <Stack.Screen name="(wedding)" key={session?.user.id} />
      </Stack.Protected>
      <Stack.Protected guard={session === null}>
        <Stack.Screen name="(signed-out)" />
      </Stack.Protected>
    </Stack>
  )
}
