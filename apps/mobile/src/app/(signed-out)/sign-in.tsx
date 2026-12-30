import { developerName, productName, signInSchema } from '@repo/core'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import logo from '../../../assets/logo.png'
import { AboutButtons } from '../../about-buttons'
import { supabase } from '../../lib/supabase'
import { Button, ErrorText, Field, Heading, Page } from '../../ui'

export default function SignInScreen() {
  const router = useRouter()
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
    <Page centred top>
      <Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel={developerName} />
      <Heading large>{productName}</Heading>
      <Field
        label="Email"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        keyboardType="email-address"
        onChangeText={setEmail}
        value={email}
      />
      <Field
        label="Password"
        autoComplete="current-password"
        onChangeText={setPassword}
        onSubmitEditing={signIn}
        secureTextEntry
        value={password}
      />
      {error && <ErrorText>{error}</ErrorText>}
      <Button label="Sign in" onPress={signIn} busy={busy} />
      <Button label="I have an invitation" onPress={() => router.push('/join')} quiet />
      <View>
        <AboutButtons privacy="/privacy-notice" last />
      </View>
    </Page>
  )
}

const styles = StyleSheet.create({ logo: { width: 170, height: 75, marginBottom: 12 } })
