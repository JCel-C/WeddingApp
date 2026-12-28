import { defaultTokens } from '@repo/brand'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {children}
    </SafeAreaView>
  )
}

export function Button({ label, onPress, busy }: { label: string; onPress: () => void; busy?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={styles.button}
    >
      {busy ? <ActivityIndicator color={defaultTokens.surface} /> : <Text style={styles.buttonText}>{label}</Text>}
    </Pressable>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="alert" style={styles.error}>
      {children}
    </Text>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: defaultTokens.background },
  title: { fontSize: 30, fontWeight: '600', color: defaultTokens.text },
  error: { fontSize: 16, color: defaultTokens.error },
  button: { alignItems: 'center', padding: 14, borderRadius: 8, backgroundColor: defaultTokens.text },
  buttonText: { fontSize: 16, color: defaultTokens.surface },
})
