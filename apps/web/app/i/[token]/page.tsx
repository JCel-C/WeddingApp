import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { formatPlainDate, isFed } from '@repo/core'
import { findGuestInvitation } from '../../../lib/guest-links'
import { AboutLinks } from '../../about-links'
import { Invitation } from '../invitation'
import { ReplyForm } from './reply-form'

/** What a messaging app's preview shows, so never anything about the guests. */
export async function generateMetadata({ params }: PageProps<'/i/[token]'>): Promise<Metadata> {
  const invitation = await findGuestInvitation((await params).token)
  // Without the maker's icon, because this page is the venue's.
  const privacy: Metadata = { icons: [], robots: { index: false, follow: false }, referrer: 'no-referrer' }
  if (!invitation) return { ...privacy, title: 'This link doesn’t work' }
  const title = invitation.coupleNames
  const place = invitation.parts.some((part) => part.atVenue) ? ` at ${invitation.brand.name}` : ''
  const description = `${formatPlainDate(invitation.date)}${place}`
  return { ...privacy, title, description, openGraph: { title, description, type: 'website' } }
}

/** Opening this page changes nothing, because messaging apps open links too. */
export default async function GuestPage({ params }: PageProps<'/i/[token]'>) {
  const { token } = await params
  const invitation = await findGuestInvitation(token)
  if (!invitation) notFound()

  const { coupleNames, replyBy, state, version, guests, courses, hasReplied } = invitation
  return (
    <main>
      <Invitation {...invitation} guests={guests.map((guest) => guest.name)} calendar={`/i/${token}/calendar`} doors={!hasReplied}>
        <ReplyForm
          token={token}
          version={version}
          state={state}
          replyBy={replyBy && formatPlainDate(replyBy)}
          coupleNames={coupleNames}
          guests={guests}
          courses={courses}
          fed={isFed(invitation)}
          hasReplied={hasReplied}
        />
        <AboutLinks from="guest" privacy={`/i/${token}/privacy`} />
      </Invitation>
    </main>
  )
}
