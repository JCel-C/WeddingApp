import { cancelPaymentSchema } from '@repo/core'
import { readBody, respond } from '../../../../../../../../../lib/api'
import { knownIds } from '../../../../../../../../../lib/costs'
import { adminClient } from '../../../../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../../../../lib/venue-api'

/** A payment stays on record after it is cancelled, but no longer counts. */
export async function POST(
  request: Request,
  { params }: RouteContext<'/api/venues/[venueId]/weddings/[id]/payments/[paymentId]/cancel'>,
) {
  return respond(async () => {
    const { venueId, id: weddingId, paymentId } = await params
    const { actorId } = await requireVenue(request, venueId, 'payments')
    knownIds(weddingId, paymentId)
    const { reason } = await readBody(request, cancelPaymentSchema)
    const { error } = await adminClient().rpc('cancel_payment', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_wedding_id: weddingId,
      p_id: paymentId,
      p_reason: reason,
    })
    check(error)
    return {}
  })
}
