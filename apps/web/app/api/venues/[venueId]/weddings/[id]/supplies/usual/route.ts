import { respond } from '../../../../../../../../lib/api'
import { knownIds } from '../../../../../../../../lib/costs'
import { adminClient } from '../../../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../../../lib/venue-api'

/** Copies the venue's usual supplies that aren't on this wedding's list. Twice changes nothing more. */
export async function POST(request: Request, { params }: RouteContext<'/api/venues/[venueId]/weddings/[id]/supplies/usual'>) {
  return respond(async () => {
    const { venueId, id: weddingId } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    knownIds(weddingId)
    const { data, error } = await adminClient().rpc('add_usual_supplies', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_wedding_id: weddingId,
    })
    check(error)
    return { added: data! }
  })
}
