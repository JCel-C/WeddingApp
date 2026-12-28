import { brandingSchema } from '@repo/brand'
import { readBody, respond } from '../../../../../lib/api'
import { adminClient } from '../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../lib/venue-api'

export async function PUT(request: Request, { params }: RouteContext<'/api/venues/[venueId]/branding'>) {
  return respond(async () => {
    const { venueId } = await params
    const { actorId } = await requireVenue(request, venueId, 'branding')
    const data = await readBody(request, brandingSchema)
    const { error } = await adminClient().rpc('save_branding', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_data: data,
    })
    check(error)
    return {}
  })
}
