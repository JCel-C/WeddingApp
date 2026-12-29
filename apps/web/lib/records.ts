import 'server-only'
import { menuSchema, roomSchema, supplySchema, tableTypeSchema, weddingSchema } from '@repo/core'
import { adminClient } from './supabase'
import { check, recordRoutes, savedOrConfirm } from './venue-api'

// A new record has no ID or version. The functions take null for that, which
// the generated types don't show.
const optional = <T>(value: T | null) => value as T

export const rooms = recordRoutes('setup', roomSchema, async ({ venueId, actorId, id, version, data }) => {
  const result = await adminClient().rpc('save_room', {
    p_venue_id: venueId,
    p_actor_id: actorId,
    p_id: optional(id),
    p_version: optional(version),
    p_data: data,
  })
  check(result.error)
  return { id: result.data! }
})

export const tableTypes = recordRoutes('setup', tableTypeSchema, async ({ venueId, actorId, id, data }) => {
  const result = await adminClient().rpc('save_table_type', {
    p_venue_id: venueId,
    p_actor_id: actorId,
    p_id: optional(id),
    p_data: data,
  })
  check(result.error)
  return { id: result.data! }
})

/** What the venue usually needs for a wedding. */
export const supplies = recordRoutes('setup', supplySchema, async ({ venueId, actorId, id, version, data }) => {
  const result = await adminClient().rpc('save_supply_item', {
    p_venue_id: venueId,
    p_actor_id: actorId,
    p_id: optional(id),
    p_version: optional(version),
    p_data: data,
  })
  check(result.error)
  return { id: result.data! }
})

export const menus = recordRoutes('setup', menuSchema, async (input) => {
  const result = await adminClient().rpc('save_menu', {
    p_venue_id: input.venueId,
    p_actor_id: input.actorId,
    p_id: optional(input.id),
    p_version: optional(input.version),
    p_confirmed_guests: optional(input.confirmedGuests),
    p_data: input.data,
  })
  check(result.error)
  return savedOrConfirm(result.data)
})

export const weddings = recordRoutes('weddings', weddingSchema, async (input) => {
  const result = await adminClient().rpc('save_wedding', {
    p_venue_id: input.venueId,
    p_actor_id: input.actorId,
    p_id: optional(input.id),
    p_confirmed_guests: optional(input.confirmedGuests),
    p_data: input.data,
  })
  check(result.error)
  return savedOrConfirm(result.data)
})
