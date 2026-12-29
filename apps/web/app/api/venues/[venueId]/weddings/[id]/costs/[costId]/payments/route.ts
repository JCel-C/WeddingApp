import { paymentSchema } from '@repo/core'
import { readBody, respond } from '../../../../../../../../../lib/api'
import { knownIds } from '../../../../../../../../../lib/costs'
import { adminClient } from '../../../../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../../../../lib/venue-api'

/** Records money that the venue received outside the app. */
export async function POST(
  request: Request,
  { params }: RouteContext<'/api/venues/[venueId]/weddings/[id]/costs/[costId]/payments'>,
) {
  return respond(async () => {
    const { venueId, id: weddingId, costId } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    knownIds(weddingId, costId)
    const { error } = await adminClient().rpc('record_payment', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_wedding_id: weddingId,
      p_cost_id: costId,
      p_data: await readBody(request, paymentSchema),
    })
    check(error)
    return {}
  }, 201)
}
