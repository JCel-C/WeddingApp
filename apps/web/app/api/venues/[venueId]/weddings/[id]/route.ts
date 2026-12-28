import { deleteWeddingSchema } from '@repo/core'
import { z } from 'zod'
import { ApiError, readBody, respond } from '../../../../../../lib/api'
import { weddings } from '../../../../../../lib/records'
import { adminClient } from '../../../../../../lib/supabase'
import { check, requireVenue } from '../../../../../../lib/venue-api'

export const PUT = weddings.replace

/** Deletes a wedding and everything in it, for good. */
export async function DELETE(request: Request, { params }: RouteContext<'/api/venues/[venueId]/weddings/[id]'>) {
  return respond(async () => {
    const { venueId, id } = await params
    const { actorId } = await requireVenue(request, venueId, 'data')
    if (!z.uuid().safeParse(id).success) throw new ApiError(404, 'That wedding was not found.')
    const { coupleNames } = await readBody(request, deleteWeddingSchema)
    const { error } = await adminClient().rpc('delete_wedding', {
      p_venue_id: venueId,
      p_actor_id: actorId,
      p_wedding_id: id,
      p_couple_names: coupleNames,
    })
    check(error)
    return {}
  })
}
