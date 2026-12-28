import { feedbackLink } from '@repo/core'
import type { Href } from 'expo-router'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking } from 'react-native'
import { Button, ErrorText } from './ui'

const address = process.env.EXPO_PUBLIC_FEEDBACK_EMAIL

/** Opens the privacy notice and, where an address is set, an email to us. */
export function AboutButtons({ privacy }: { privacy: Href }) {
  const router = useRouter()
  const [failed, setFailed] = useState(false)
  return (
    <>
      <Button label="Privacy" onPress={() => router.push(privacy)} quiet />
      {address && (
        <Button
          label="Send feedback"
          onPress={() => Linking.openURL(feedbackLink(address, 'couple')).catch(() => setFailed(true))}
          quiet
        />
      )}
      {failed && <ErrorText>{`There’s no email app here. You can write to ${address}.`}</ErrorText>}
    </>
  )
}
