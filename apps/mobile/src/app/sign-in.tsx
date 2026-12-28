import { defaultTokens } from '@repo/brand'
import { productName, signInSchema } from '@repo/core'
import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { supabase } from '../lib/supabase'
import { Button, ErrorText, Screen } from '../ui'

export default function SignInScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function signIn() {
    const parsed = signInSchema.safeParse({ email, password })
    if (!parsed.success) return setError('Enter your email and password.')

    setBusy(true)
    setError(undefined)
    const result = await supabase.auth.signInWithPassword(parsed.data)
    // On success, the layout moves on to the home screen.
    if (result.error) {
      setError(
        result.error.status === 400
          ? 'That email and password don’t match.'
          : 'There’s a problem with the connection. Check it and try again.',
      )
      setBusy(false)
    }
  }

  return (
    <Screen title={productName}>
      <View style={styles.field}>
        <Text style={styles.label}>Email</Text>
        <TextInput
          accessibilityLabel="Email"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
          onChangeText={setEmail}
          style={styles.input}
          value={email}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Password</Text>
        <TextInput
          accessibilityLabel="Password"
          autoComplete="current-password"
          onChangeText={setPassword}
          onSubmitEditing={signIn}
          secureTextEntry
          style={styles.input}
          value={password}
        />
      </View>
      {error && <ErrorText>{error}</ErrorText>}
      <Button label="Sign in" onPress={signIn} busy={busy} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  label: { fontSize: 16, fontWeight: '500', color: defaultTokens.text },
  input: {
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderRadius: 8,
    borderColor: defaultTokens.mutedText,
    backgroundColor: defaultTokens.surface,
    color: defaultTokens.text,
  },
})
