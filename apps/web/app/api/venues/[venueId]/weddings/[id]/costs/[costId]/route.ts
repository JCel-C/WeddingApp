import { costSchema, saveRequest } from '@repo/core'
import { readBody, respond } from '../../../../../../../../lib/api'
import { knownIds, saveCost } from '../../../../../../../../lib/costs'
import { adminClient } from '../../../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../../../lib/venue-api'

type Context = RouteContext<'/api/venues/[venueId]/weddings/[id]/costs/[costId]'>

export async function PUT(request: Request, { params }: Context) {
  return respond(async () => {
    const { venueId, id: weddingId, costId } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    const { data, version } = await readBody(request, saveRequest(costSchema))
    return saveCost({ venueId, weddingId, actorId, id: costId, version: version ?? null, data })
  })
}

/** Only while nothing was ever paid towards it. */
export async function DELETE(request: Request, { params }: Context) {
  return respond(async () => {
    const { venueId, id: weddingId, costId } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    knownIds(weddingId, costId)
    const { error } = await adminClient().rpc('delete_cost', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_wedding_id: weddingId,
      p_id: costId,
    })
    check(error)
    return {}
  })
}
