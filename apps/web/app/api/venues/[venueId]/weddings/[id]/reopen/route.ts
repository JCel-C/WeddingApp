import { z } from 'zod'
import { ApiError, respond } from '../../../../../../../lib/api'
import { adminClient } from '../../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../../lib/venue-api'

/** Lets the couple and their guests make changes again. */
export async function POST(request: Request, { params }: RouteContext<'/api/venues/[venueId]/weddings/[id]/reopen'>) {
  return respond(async () => {
    const { venueId, id } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    if (!z.uuid().safeParse(id).success) throw new ApiError(404, 'That wedding was not found.')
    const { error } = await adminClient().rpc('reopen_wedding', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_wedding_id: id,
    })
    check(error)
    return {}
  })
}
