import { z } from 'zod'
import { ApiError, respond } from '../../../../../../../lib/api'
import { adminClient } from '../../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../../lib/venue-api'

/** Everything the app holds about one wedding. A POST, because each copy taken is recorded. */
export async function POST(request: Request, { params }: RouteContext<'/api/venues/[venueId]/weddings/[id]/export'>) {
  return respond(async () => {
    const { venueId, id } = await params
    const { actorId } = await requireVenue(request, venueId, 'data')
    if (!z.uuid().safeParse(id).success) throw new ApiError(404, 'That wedding was not found.')
    const { data, error } = await adminClient().rpc('export_wedding', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_wedding_id: id,
    })
    check(error)
    return data as object
  })
}
