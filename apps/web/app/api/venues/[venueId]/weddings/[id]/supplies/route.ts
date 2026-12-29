import { saveRequest, supplySchema } from '@repo/core'
import { readBody, respond } from '../../../../../../../lib/api'
import { saveSupply } from '../../../../../../../lib/supplies'
import { requireVenue } from '../../../../../../../lib/venue-api'

/** Something that only this wedding needs. */
export async function POST(request: Request, { params }: RouteContext<'/api/venues/[venueId]/weddings/[id]/supplies'>) {
  return respond(async () => {
    const { venueId, id: weddingId } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    const { data } = await readBody(request, saveRequest(supplySchema))
    return saveSupply({ venueId, weddingId, actorId, id: null, version: null, data })
  }, 201)
}
