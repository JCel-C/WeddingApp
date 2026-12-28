import { defaultTokens } from '@repo/brand'
import { productName } from '@repo/core'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { readStatus } from '../lib/read-status'

type State = { kind: 'loading' } | { kind: 'ready'; message: string } | { kind: 'error' }

export default function HomeScreen() {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    readStatus().then(
      (message) => current && setState({ kind: 'ready', message }),
      (error: unknown) => {
        console.warn('Could not read app_status:', error)
        if (current) setState({ kind: 'error' })
      },
    )
    return () => {
      current = false
    }
  }, [attempt])

  function retry() {
    setState({ kind: 'loading' })
    setAttempt((value) => value + 1)
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        {productName}
      </Text>
      {state.kind === 'loading' && <ActivityIndicator accessibilityLabel="Loading" color={defaultTokens.text} />}
      {state.kind === 'ready' && (
        <View style={styles.card}>
          <Text style={styles.label}>Read from the database</Text>
          <Text style={styles.message}>{state.message}</Text>
        </View>
      )}
      {state.kind === 'error' && (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            The database could not be read. Check that this phone is on the same Wi-Fi as the computer.
          </Text>
          <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: defaultTokens.background },
  title: { fontSize: 30, fontWeight: '600', color: defaultTokens.text },
  card: { gap: 4, padding: 16, borderRadius: 8, backgroundColor: defaultTokens.surface },
  label: { fontSize: 14, color: defaultTokens.mutedText },
  message: { fontSize: 16, color: defaultTokens.text },
  error: { fontSize: 16, color: defaultTokens.error },
  button: { alignItems: 'center', padding: 14, borderRadius: 8, backgroundColor: defaultTokens.text },
  buttonText: { fontSize: 16, color: defaultTokens.surface },
})
