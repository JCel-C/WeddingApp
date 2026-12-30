import { feedbackLink } from '@repo/core'
import type { Href } from 'expo-router'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking } from 'react-native'
import { ErrorText, Row } from './ui'

const address = process.env.EXPO_PUBLIC_FEEDBACK_EMAIL

/** Opens the privacy notice and, where an address is set, an email to us. */
export function AboutButtons({ privacy, last = false }: { privacy: Href; last?: boolean }) {
  const router = useRouter()
  const [failed, setFailed] = useState(false)
  return (
    <>
      <Row label="Privacy" icon="privacy" onPress={() => router.push(privacy)} last={last && !address} />
      {address && (
        <Row
          label="Send feedback"
          icon="message"
          last={last}
          onPress={() => Linking.openURL(feedbackLink(address, 'couple')).catch(() => setFailed(true))}
        />
      )}
      {failed && <ErrorText>{`There’s no email app here. You can write to ${address}.`}</ErrorText>}
    </>
  )
}
