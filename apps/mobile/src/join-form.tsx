import { invitationTokenIn, minimumPasswordLength } from '@repo/core'
import { useState } from 'react'
import { callApi } from './lib/requests'
import { useSession } from './lib/session'
import { supabase } from './lib/supabase'
import { Button, ErrorText, Field, Txt } from './ui'

/** Accepts the link from the venue's email, for someone signed in or out. */
export function JoinForm({
  onAccepted,
  onSignInFailed,
}: {
  onAccepted?: () => void
  onSignInFailed?: () => void
}) {
  const session = useSession()
  const [link, setLink] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function accept() {
    const token = invitationTokenIn(link)
    if (!token) return setError('Paste the whole link from the invitation email.')
    if (!session && password.length < minimumPasswordLength) {
      return setError(`Choose a password of at least ${minimumPasswordLength} characters.`)
    }

    setBusy(true)
    setError(undefined)
    const result = await callApi('POST', '/invitations/accept', session ? { token } : { token, password })
    if (!result.ok) {
      setError(result.message)
      return setBusy(false)
    }
    if (!session) {
      const signedIn = await supabase.auth.signInWithPassword({ email: String(result.data.email), password })
      // The account exists now, so a lost connection here only means signing in.
      // Otherwise the layout moves on to the home screen.
      if (signedIn.error) onSignInFailed?.()
    }
    onAccepted?.()
    setBusy(false)
  }

  return (
    <>
      <Txt>Copy the link from the email your venue sent you, then paste it here.</Txt>
      <Field
        label="Invitation link"
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
        onChangeText={setLink}
        value={link}
      />
      {!session && (
        <Field
          label="Choose a password"
          hint={`At least ${minimumPasswordLength} characters`}
          autoComplete="new-password"
          maxLength={72}
          onChangeText={setPassword}
          secureTextEntry
          value={password}
        />
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <Button label="Accept invitation" onPress={accept} busy={busy} />
    </>
  )
}
