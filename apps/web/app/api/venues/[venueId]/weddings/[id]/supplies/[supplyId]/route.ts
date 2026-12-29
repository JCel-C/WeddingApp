import { saveRequest, supplySchema } from '@repo/core'
import { readBody, respond } from '../../../../../../../../lib/api'
import { knownIds } from '../../../../../../../../lib/costs'
import { adminClient } from '../../../../../../../../lib/supabase'
import { saveSupply } from '../../../../../../../../lib/supplies'
import { check, requireVenue } from '../../../../../../../../lib/venue-api'

type Context = RouteContext<'/api/venues/[venueId]/weddings/[id]/supplies/[supplyId]'>

export async function PUT(request: Request, { params }: Context) {
  return respond(async () => {
    const { venueId, id: weddingId, supplyId } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    const { data, version } = await readBody(request, saveRequest(supplySchema))
    return saveSupply({ venueId, weddingId, actorId, id: supplyId, version: version ?? null, data })
  })
}

/** Only while it isn't ordered. */
export async function DELETE(request: Request, { params }: Context) {
  return respond(async () => {
    const { venueId, id: weddingId, supplyId } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    knownIds(weddingId, supplyId)
    const { error } = await adminClient().rpc('delete_wedding_supply', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_wedding_id: weddingId,
      p_id: supplyId,
    })
    check(error)
    return {}
  })
}
