import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { formatPlainDate } from '@repo/core'
import { findGuestInvitation } from '../../../lib/guest-links'
import { AboutLinks } from '../../about-links'
import { Branded } from '../../branded'
import { ReplyForm } from './reply-form'

/** What a messaging app's preview shows, so never anything about the guests. */
export async function generateMetadata({ params }: PageProps<'/i/[token]'>): Promise<Metadata> {
  const invitation = await findGuestInvitation((await params).token)
  // Without the maker's icon, because this page is the venue's.
  const privacy: Metadata = { icons: [], robots: { index: false, follow: false }, referrer: 'no-referrer' }
  if (!invitation) return { ...privacy, title: 'This link doesn’t work' }
  const title = invitation.coupleNames
  const description = `${formatPlainDate(invitation.date)} at ${invitation.brand.name}`
  return { ...privacy, title, description, openGraph: { title, description, type: 'website' } }
}

/** Opening this page changes nothing, because messaging apps open links too. */
export default async function GuestPage({ params }: PageProps<'/i/[token]'>) {
  const { token } = await params
  const invitation = await findGuestInvitation(token)
  if (!invitation) notFound()

  const { brand, coupleNames, date, replyBy, state, version, guests, courses, hasReplied } = invitation
  return (
    <main className="flex min-h-dvh flex-col *:grow">
      <Branded brand={brand} title={coupleNames}>
        <p>
          You’re invited to our wedding on <strong className="font-semibold">{formatPlainDate(date)}</strong> at{' '}
          {brand.name}.
        </p>
        <ReplyForm
          token={token}
          version={version}
          state={state}
          replyBy={replyBy && formatPlainDate(replyBy)}
          coupleNames={coupleNames}
          guests={guests}
          courses={courses}
          hasReplied={hasReplied}
        />
        <AboutLinks from="guest" privacy={`/i/${token}/privacy`} />
      </Branded>
    </main>
  )
}
