import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { privacyNotice } from '@repo/core'
import { findGuestInvitation } from '../../../../lib/guest-links'
import { Branded } from '../../../branded'
import { PrivacyNotice } from '../../../privacy-notice'

export const metadata: Metadata = { title: privacyNotice.title, icons: [], robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** The notice in the venue's look, for a guest who came from their invitation. */
export default async function GuestPrivacyPage({ params }: PageProps<'/i/[token]/privacy'>) {
  const { token } = await params
  const invitation = await findGuestInvitation(token)
  if (!invitation) notFound()
  return (
    <main className="flex min-h-dvh flex-col *:grow">
      <Branded brand={{ ...invitation.brand, welcomeText: '' }} title={privacyNotice.title}>
        <Link href={`/i/${token}`} className="self-start py-3 underline">
          Back to the invitation
        </Link>
        <PrivacyNotice />
      </Branded>
    </main>
  )
}
