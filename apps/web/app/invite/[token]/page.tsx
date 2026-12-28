import type { Metadata } from 'next'
import { findInvitation } from '../../../lib/invitations'
import { sessionClient } from '../../../lib/supabase'
import { SignOutButton } from '../../sign-out-button'
import { Screen } from '../../ui'
import { AcceptForm } from './accept-form'

// The address holds a private link, so keep it out of search and other sites.
export const metadata: Metadata = { robots: { index: false }, referrer: 'no-referrer' }

/** Opening this page changes nothing, because email apps open links to check them. */
export default async function InvitePage({ params }: PageProps<'/invite/[token]'>) {
  const { token } = await params
  const invitation = await findInvitation(token)
  if (!invitation) {
    return (
      <Screen title="This invitation can’t be used">
        <p>It has expired, was cancelled or has already been used. Ask the venue to send a new one.</p>
      </Screen>
    )
  }

  const { data } = await (await sessionClient()).auth.getUser()
  const signedInAs = data.user?.email?.toLowerCase()
  if (signedInAs && signedInAs !== invitation.email) {
    return (
      <Screen title="This invitation is for someone else">
        <p>
          It was sent to {invitation.email}, but you’re signed in as {signedInAs}. Sign out, then open the link again.
        </p>
        <SignOutButton />
      </Screen>
    )
  }

  return (
    <Screen title={invitation.venueName}>
      <p>
        {invitation.kind === 'couple'
          ? 'You’re invited to plan your wedding with us.'
          : 'You’re invited to join the venue team.'}
      </p>
      <AcceptForm token={token} email={invitation.email} signedIn={Boolean(signedInAs)} />
    </Screen>
  )
}
