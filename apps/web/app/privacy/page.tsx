import type { Metadata } from 'next'
import { privacyNotice } from '@repo/core'
import { PrivacyNotice } from '../privacy-notice'
import { Screen } from '../ui'

export const metadata: Metadata = { title: privacyNotice.title }

export default function PrivacyPage() {
  return (
    <Screen title={privacyNotice.title}>
      <PrivacyNotice />
    </Screen>
  )
}
