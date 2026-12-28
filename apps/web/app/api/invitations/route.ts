import { canInvite, createInvitationSchema, venueRoleSchema } from '@repo/core'
import { ApiError, readBody, requireUser, respond } from '../../../lib/api'
import { invite } from '../../../lib/invitations'

export async function POST(request: Request) {
  return respond(async () => {
    const { client, user } = await requireUser(request)
    const body = await readBody(request, createInvitationSchema)

    // These reads go through RLS, so other venues' records are not found.
    let venueId: string
    if (body.kind === 'couple') {
      const { data } = await client.from('weddings').select('venue_id').eq('id', body.weddingId).maybeSingle()
      if (!data) throw new ApiError(404, 'That wedding was not found.')
      venueId = data.venue_id
    } else {
      venueId = body.venueId
    }

    const { data: member } = await client
      .from('venue_members')
      .select('role, venues (name)')
      .eq('venue_id', venueId)
      .eq('user_id', user.id)
      .maybeSingle()
    if (!member) throw new ApiError(404, 'That venue was not found.')
    if (!canInvite(venueRoleSchema.parse(member.role), body.kind)) {
      throw new ApiError(403, 'Only a venue admin can invite staff.')
    }

    const id = await invite({
      venueId,
      venueName: member.venues.name,
      email: body.email,
      actorId: user.id,
      ...(body.kind === 'venue' ? { role: body.role } : { weddingId: body.weddingId }),
    })
    return { id }
  }, 201)
}
