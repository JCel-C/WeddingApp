import 'server-only'
import { costColumns, costsOverview, dateInZone, type Cost } from '@repo/core'
import { z } from 'zod'
import { ApiError } from './api'
import { adminClient, type sessionClient } from './supabase'
import { check } from './venue-api'

export function knownIds(...ids: string[]) {
  if (!ids.every((id) => z.uuid().safeParse(id).success)) throw new ApiError(404, 'That was not found.')
}

export async function saveCost(input: {
  venueId: string
  weddingId: string
  actorId: string
  /** null for a new cost. */
  id: string | null
  version: number | null
  data: Cost
}) {
  knownIds(input.weddingId, ...(input.id === null ? [] : [input.id]))
  const { data, error } = await adminClient().rpc('save_cost', {
    p_venue_id: input.venueId,
    p_actor_id: input.actorId,
    p_wedding_id: input.weddingId,
    // The function takes null for a new cost, which the generated types don't show.
    p_id: input.id as string,
    p_version: input.version as number,
    p_data: input.data,
  })
  check(error)
  return { id: data! }
}

/** Read as the signed-in person, so the database checks that they may see it. */
export async function readCosts(
  client: Awaited<ReturnType<typeof sessionClient>>,
  venue: { id: string; time_zone: string },
  weddingId: string,
) {
  const { data } = await client
    .from('wedding_costs')
    .select(costColumns)
    .eq('venue_id', venue.id)
    .eq('wedding_id', weddingId)
    .throwOnError()
  return costsOverview(data, dateInZone(new Date(), venue.time_zone))
}
