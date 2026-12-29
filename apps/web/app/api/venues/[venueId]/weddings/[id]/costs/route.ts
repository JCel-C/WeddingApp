import { costSchema, saveRequest } from '@repo/core'
import { readBody, respond } from '../../../../../../../lib/api'
import { saveCost } from '../../../../../../../lib/costs'
import { requireVenue } from '../../../../../../../lib/venue-api'

export async function POST(request: Request, { params }: RouteContext<'/api/venues/[venueId]/weddings/[id]/costs'>) {
  return respond(async () => {
    const { venueId, id: weddingId } = await params
    const { actorId } = await requireVenue(request, venueId, 'weddings')
    const { data } = await readBody(request, saveRequest(costSchema))
    return saveCost({ venueId, weddingId, actorId, id: null, version: null, data })
  }, 201)
}
