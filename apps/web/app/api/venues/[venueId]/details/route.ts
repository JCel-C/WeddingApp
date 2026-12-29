import { saveVenueDetailsSchema } from '@repo/core'
import { readBody, respond } from '../../../../../lib/api'
import { adminClient } from '../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../lib/venue-api'

/** Saves a draft. Couples and guests keep seeing what was last published. */
export async function PUT(request: Request, { params }: RouteContext<'/api/venues/[venueId]/details'>) {
  return respond(async () => {
    const { venueId } = await params
    const { actorId } = await requireVenue(request, venueId, 'setup')
    const { version, data } = await readBody(request, saveVenueDetailsSchema)
    const saved = await adminClient().rpc('save_venue_draft', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_version: version,
      p_data: data,
    })
    check(saved.error)
    return { version: saved.data! }
  })
}
