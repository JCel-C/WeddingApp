import { publishVenueDetailsSchema } from '@repo/core'
import { readBody, respond } from '../../../../../../lib/api'
import { adminClient } from '../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../lib/venue-api'

/** Shows the saved draft to the venue's couples and their guests. */
export async function POST(request: Request, { params }: RouteContext<'/api/venues/[venueId]/details/publish'>) {
  return respond(async () => {
    const { venueId } = await params
    const { actorId } = await requireVenue(request, venueId, 'setup')
    const { version } = await readBody(request, publishVenueDetailsSchema)
    const { error } = await adminClient().rpc('publish_venue_details', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_version: version,
    })
    check(error)
    return {}
  })
}
