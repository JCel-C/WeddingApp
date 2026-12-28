import { acceptInvitationSchema } from '@repo/core'
import { ApiError, readBody, readUser, respond } from '../../../../lib/api'
import { acceptInvitation, findInvitation } from '../../../../lib/invitations'
import { adminClient, sessionClient } from '../../../../lib/supabase'

const refused = 'This invitation has expired, was cancelled or has already been used.'

/**
 * Someone signed in with the invited address just accepts. Anyone else sets a
 * password, which creates the account. Holding the link proves they own the
 * address, because it was only sent there.
 */
export async function POST(request: Request) {
  return respond(async () => {
    const session = await readUser(request)
    const { token, password } = await readBody(request, acceptInvitationSchema)
    const invitation = await findInvitation(token)
    if (!invitation) throw new ApiError(410, refused)

    if (session?.user.email?.toLowerCase() === invitation.email) {
      if (!(await acceptInvitation(token, session.user.id))) throw new ApiError(410, refused)
      return { kind: invitation.kind }
    }

    if (session) throw new ApiError(403, `This invitation is for ${invitation.email}. Sign out first.`)
    if (!password) throw new ApiError(400, 'Choose a password.')

    const admin = adminClient()
    const { data, error } = await admin.auth.admin.createUser({
      email: invitation.email,
      password,
      email_confirm: true,
    })
    if (error?.code === 'email_exists') {
      throw new ApiError(409, 'You already have an account. Sign in, then open this link again.')
    }
    if (error?.code === 'weak_password') throw new ApiError(400, 'Choose a stronger password.')
    if (error) throw new Error(`Could not create the account: ${error.code}`)

    let accepted = false
    try {
      accepted = await acceptInvitation(token, data.user.id)
    } finally {
      // Don't leave behind an account that belongs to nothing.
      if (!accepted) await admin.auth.admin.deleteUser(data.user.id)
    }
    if (!accepted) throw new ApiError(410, refused)

    if (!request.headers.has('authorization')) {
      await (await sessionClient()).auth.signInWithPassword({ email: invitation.email, password })
    }
    // The app needs the address to sign in with the new password.
    return { kind: invitation.kind, email: invitation.email }
  })
}
