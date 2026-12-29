import { supplyOrderSchema } from '@repo/core'
import { readBody, respond } from '../../../../../../../../../lib/api'
import { knownIds } from '../../../../../../../../../lib/costs'
import { adminClient } from '../../../../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../../../../lib/venue-api'

/** Notes that something was ordered or arrived. Nothing is sent to the supplier. */
export async function PUT(
  request: Request,
  { params }: RouteContext<'/api/venues/[venueId]/weddings/[id]/supplies/[supplyId]/order'>,
) {
  return respond(async () => {
    const { venueId, id: weddingId, supplyId } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    knownIds(weddingId, supplyId)
    const { version, status, orderedQuantity } = await readBody(request, supplyOrderSchema)
    const { error } = await adminClient().rpc('set_supply_order', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_wedding_id: weddingId,
      p_id: supplyId,
      p_version: version,
      p_status: status,
      // The function takes null for something not ordered, which the generated types don't show.
      p_ordered_quantity: orderedQuantity as number,
    })
    check(error)
    return {}
  })
}
