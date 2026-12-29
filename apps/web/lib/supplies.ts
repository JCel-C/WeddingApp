import 'server-only'
import { dateInZone, suppliesOverview, weddingSupplyColumns, type Supply } from '@repo/core'
import { knownIds } from './costs'
import { adminClient, type sessionClient } from './supabase'
import { check } from './venue-api'

export async function saveSupply(input: {
  venueId: string
  weddingId: string
  actorId: string
  /** null for something new. */
  id: string | null
  version: number | null
  data: Supply
}) {
  knownIds(input.weddingId, ...(input.id === null ? [] : [input.id]))
  const { data, error } = await adminClient().rpc('save_wedding_supply', {
    p_venue_id: input.venueId,
    p_actor_id: input.actorId,
    p_wedding_id: input.weddingId,
    // The function takes null for something new, which the generated types don't show.
    p_id: input.id as string,
    p_version: input.version as number,
    p_data: input.data,
  })
  check(error)
  return { id: data! }
}

/** Read as the signed-in person, so the database checks that they may see it. */
export async function readSupplies(
  client: Awaited<ReturnType<typeof sessionClient>>,
  venue: { id: string; time_zone: string },
  wedding: { id: string; date: string },
) {
  // Reception guests, because they are the ones at the tables.
  const replies = (rsvp: string) =>
    client
      .from('guests')
      .select('id, households!inner (id)', { count: 'exact', head: true })
      .eq('venue_id', venue.id)
      .eq('wedding_id', wedding.id)
      .eq('rsvp', rsvp)
      .neq('households.invited_to', 'ceremony')
      .throwOnError()
  const [rows, coming, waiting, tables] = await Promise.all([
    client.from('wedding_supplies').select(weddingSupplyColumns).eq('venue_id', venue.id).eq('wedding_id', wedding.id).throwOnError(),
    replies('attending'),
    replies('pending'),
    client
      .from('layout_tables')
      .select('id', { count: 'exact', head: true })
      .eq('venue_id', venue.id)
      .eq('wedding_id', wedding.id)
      .throwOnError(),
  ])
  const counts = { guests: coming.count ?? 0, tables: tables.count ?? 0 }
  return {
    ...suppliesOverview(rows.data, counts, wedding.date, dateInZone(new Date(), venue.time_zone)),
    counts,
    /** Guests who may still say yes. */
    waiting: waiting.count ?? 0,
  }
}
