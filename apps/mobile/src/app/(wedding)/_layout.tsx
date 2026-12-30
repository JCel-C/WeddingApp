import { formatPlainDate, productName } from '@repo/core'
import { Stack, usePathname } from 'expo-router'
import { useCallback, useState } from 'react'
import { Bar, hasBar } from '../../bar'
import { JoinForm } from '../../join-form'
import { BarContext } from '../../lib/bar'
import { readMyWeddings } from '../../lib/data'
import { useSession } from '../../lib/session'
import { supabase } from '../../lib/supabase'
import { fontStyle, ThemeProvider } from '../../lib/theme'
import { useLayoutLoad } from '../../lib/use-load'
import { WeddingContext } from '../../lib/wedding'
import { Button, Heading, Page, Txt, Waiting } from '../../ui'

/** Loads the wedding first, so every screen inside has it and the venue's look. */
export default function WeddingLayout() {
  const withBar = hasBar(usePathname())
  const userId = useSession()?.user.id
  const [chosenId, setChosenId] = useState<string>()
  const loaded = useLayoutLoad(useCallback(async () => (userId ? readMyWeddings(userId) : []), [userId]))

  const weddings = loaded.data
  if (!weddings) return <Waiting loaded={loaded} what="your wedding" />

  const wedding = weddings.length === 1 ? weddings[0] : weddings.find(({ id }) => id === chosenId)
  if (!wedding) {
    return (
      <Page centred top>
        <Heading large>{productName}</Heading>
        {weddings.length === 0 ? (
          <>
            <Txt>There’s no wedding here yet. This app is for couples. Venue teams sign in on the web.</Txt>
            <JoinForm onAccepted={loaded.refresh} />
          </>
        ) : (
          <Txt>Which wedding are you planning?</Txt>
        )}
        {weddings.map(({ id, coupleNames, date }) => (
          <Button key={id} label={`${coupleNames}, ${formatPlainDate(date)}`} onPress={() => setChosenId(id)} />
        ))}
        <Button label="Sign out" onPress={() => supabase.auth.signOut({ scope: 'local' })} quiet />
      </Page>
    )
  }

  const { tokens } = wedding
  return (
    <WeddingContext value={{ wedding, refresh: loaded.refresh }}>
      <ThemeProvider value={tokens}>
        <BarContext value={withBar}>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: tokens.background },
              headerTintColor: tokens.primaryText,
              headerTitleStyle: { ...fontStyle(tokens.font, 'bold'), fontSize: 18 },
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              contentStyle: { backgroundColor: tokens.background },
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false, title: 'Home' }} />
            <Stack.Screen name="dishes" options={{ title: 'Dishes' }} />
            <Stack.Screen name="guests" options={{ title: 'Guests' }} />
            <Stack.Screen name="plan" options={{ title: 'Room plan' }} />
            <Stack.Screen name="arrange" options={{ title: 'Arrange tables' }} />
            <Stack.Screen name="tables/[id]" options={{ title: 'Seats' }} />
            <Stack.Screen name="final" options={{ title: 'Final numbers' }} />
            <Stack.Screen name="invitation" options={{ title: 'Invitation' }} />
            <Stack.Screen name="venue" options={{ title: 'Your venue' }} />
            <Stack.Screen name="costs" options={{ title: 'Costs' }} />
            <Stack.Screen name="privacy" options={{ title: 'Privacy' }} />
            <Stack.Screen name="import" options={{ title: 'Paste a list' }} />
            <Stack.Screen name="households/[id]" options={{ title: 'Household' }} />
          </Stack>
          {withBar && <Bar />}
        </BarContext>
      </ThemeProvider>
    </WeddingContext>
  )
}
