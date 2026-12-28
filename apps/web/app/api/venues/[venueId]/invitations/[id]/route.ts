import { z } from 'zod'
import { ApiError, respond } from '../../../../../../lib/api'
import { adminClient } from '../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../lib/venue-api'

/** Cancels an invitation. Staff may cancel a couple's, but not a colleague's. */
export async function DELETE(request: Request, { params }: RouteContext<'/api/venues/[venueId]/invitations/[id]'>) {
  return respond(async () => {
    const { venueId, id } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    const admin = adminClient()
    const { data: invitation } = z.uuid().safeParse(id).success
      ? await admin.from('invitations').select('kind').eq('venue_id', venueId).eq('id', id).maybeSingle()
      : { data: null }
    if (!invitation) throw new ApiError(404, 'That invitation was not found.')
    if (invitation.kind === 'venue') await requireVenue(request, venueId, 'team')

    const { error } = await admin.rpc('revoke_invitation', { p_venue_id: venueId, p_actor_id: actorId, p_id: id })
    check(error)
    return {}
  })
}
