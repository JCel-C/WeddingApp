import { replyProblems, replySchema } from '@repo/core'
import { ApiError, readBody, respond } from '../../../lib/api'
import { addressOf, allowRequest, findGuestInvitation } from '../../../lib/guest-links'
import { adminClient } from '../../../lib/supabase'
import { check } from '../../../lib/venue-api'

const tooMany = () => new ApiError(429, 'Too many tries. Wait a minute, then try again.')

/** Saves a household's reply. The link is the only proof needed, so no session is read. */
export async function POST(request: Request) {
  return respond(async () => {
    if (!(await allowRequest('reply', addressOf(request.headers), 60))) throw tooMany()
    const { token, version, guests } = await readBody(request, replySchema)
    const invitation = await findGuestInvitation(token)
    if (!invitation) throw new ApiError(404, 'This link doesn’t work any more. Ask the couple for a new one.')
    // Also by household, because an address can be shared or changed.
    if (!(await allowRequest('reply', invitation.householdId, 20))) throw tooMany()

    if (invitation.state !== 'open') {
      throw new ApiError(409, 'Replies are closed. Contact the couple if something needs to change.')
    }
    const named = invitation.guests.map((guest) => ({ ...guest, ...guests.find(({ id }) => id === guest.id) }))
    const [problem] = replyProblems(named, invitation.courses)
    if (problem) throw new ApiError(400, problem.message)

    const { data, error } = await adminClient().rpc('save_reply', {
      p_household_id: invitation.householdId,
      p_link_version: invitation.linkVersion,
      p_version: version,
      p_guests: guests,
    })
    check(error)
    return { version: data }
  })
}
