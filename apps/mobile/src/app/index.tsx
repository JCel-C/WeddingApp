import { defaultTokens } from '@repo/brand'
import { formatPlainDate, productName } from '@repo/core'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { useSession } from '../lib/session'
import { supabase } from '../lib/supabase'
import { Button, ErrorText, Screen } from '../ui'

/** Weddings this person is marrying at. Venue staff see none here. */
async function readMyWeddings(userId: string) {
  const { data, error } = await supabase
    .from('wedding_members')
    .select('weddings (id, couple_names, wedding_date, venues (name))')
    .eq('user_id', userId)
  if (error) throw new Error(error.message)
  return data.map((row) => row.weddings)
}

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; weddings: Awaited<ReturnType<typeof readMyWeddings>> }

export default function HomeScreen() {
  const userId = useSession()?.user.id
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!userId) return
    let current = true
    readMyWeddings(userId).then(
      (weddings) => current && setState({ kind: 'ready', weddings }),
      () => current && setState({ kind: 'error' }),
    )
    return () => {
      current = false
    }
  }, [userId, attempt])

  function retry() {
    setState({ kind: 'loading' })
    setAttempt((value) => value + 1)
  }

  return (
    <Screen title={productName}>
      {state.kind === 'loading' && <ActivityIndicator accessibilityLabel="Loading" color={defaultTokens.text} />}
      {state.kind === 'error' && (
        <>
          <ErrorText>Your wedding couldn’t be loaded. Check your connection.</ErrorText>
          <Button label="Try again" onPress={retry} />
        </>
      )}
      {state.kind === 'ready' && state.weddings.length === 0 && (
        <Text style={styles.text}>This app is for couples. Venue teams sign in on the web.</Text>
      )}
      {state.kind === 'ready' &&
        state.weddings.map((wedding) => (
          <View key={wedding.id} style={styles.card}>
            <Text style={styles.names}>{wedding.couple_names}</Text>
            <Text style={styles.text}>{formatPlainDate(wedding.wedding_date)}</Text>
            <Text style={styles.text}>{wedding.venues.name}</Text>
          </View>
        ))}
      <Button label="Sign out" onPress={() => supabase.auth.signOut({ scope: 'local' })} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: { gap: 4, padding: 16, borderRadius: 8, backgroundColor: defaultTokens.surface },
  names: { fontSize: 20, fontWeight: '600', color: defaultTokens.text },
  text: { fontSize: 16, color: defaultTokens.text },
})
