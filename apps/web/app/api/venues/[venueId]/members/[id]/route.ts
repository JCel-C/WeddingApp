import { z } from 'zod'
import { ApiError, respond } from '../../../../../../lib/api'
import { adminClient } from '../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../lib/venue-api'

/** Removes someone from the team. They lose access at once. */
export async function DELETE(request: Request, { params }: RouteContext<'/api/venues/[venueId]/members/[id]'>) {
  return respond(async () => {
    const { venueId, id } = await params
    const { actorId } = await requireVenue(request, venueId, 'team')
    if (!z.uuid().safeParse(id).success) throw new ApiError(404, 'That person is not on the team.')
    const { error } = await adminClient().rpc('remove_venue_member', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_user_id: id,
    })
    check(error)
    return {}
  })
}
