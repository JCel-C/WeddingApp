import 'server-only'
import { canManage, saveRequest, venueRoleSchema, type VenueArea } from '@repo/core'
import type { PostgrestError } from '@supabase/supabase-js'
import { z } from 'zod'
import { ApiError, readBody, requireUser, respond } from './api'
import { adminClient } from './supabase'

/** The signed-in person's place in a venue, if they may change this area of it. */
export async function requireVenue(request: Request, venueId: string, area: VenueArea) {
  const { client, user } = await requireUser(request)
  const notFound = new ApiError(404, 'That venue was not found.')
  if (!z.uuid().safeParse(venueId).success) throw notFound

  const { data: member } = await client
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', user.id)
    .maybeSingle()
  if (!member) throw notFound
  if (!canManage(venueRoleSchema.parse(member.role), area)) {
    throw new ApiError(403, 'Only a venue admin can do this.')
  }
  return { actorId: user.id }
}

/** Passes on the database functions' own messages, which are written for people. */
export function check(error: PostgrestError | null) {
  if (!error) return
  if (error.code === 'UE404') throw new ApiError(404, error.message)
  if (error.code === 'UE409') throw new ApiError(409, error.message)
  throw new Error(`Database error ${error.code}`)
}

/** What save_menu and save_wedding return. */
const saveResult = z.discriminatedUnion('saved', [
  z.object({ saved: z.literal(true), id: z.uuid() }),
  z.object({ saved: z.literal(false), guests: z.number(), weddings: z.number() }),
])

/** Asks the person to confirm, if the database says that others are affected. */
export function savedOrConfirm(result: unknown) {
  const parsed = saveResult.parse(result)
  if (parsed.saved) return { id: parsed.id }
  throw new ApiError(409, 'This affects choices that were already made.', {
    confirm: { guests: parsed.guests, weddings: parsed.weddings },
  })
}

export interface Save<Data> {
  venueId: string
  actorId: string
  /** null for something new. */
  id: string | null
  version: number | null
  confirmedGuests: number | null
  data: Data
}

type VenueContext = { params: Promise<{ venueId: string }> }
type ItemContext = { params: Promise<{ venueId: string; id: string }> }

const itemId = (id: string) => {
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, 'That was not found.')
  return id
}

/** The create, replace and delete routes that every kind of record shares. */
export function recordRoutes<T extends z.ZodType>(
  area: VenueArea,
  schema: T,
  save: (input: Save<z.infer<T>>) => Promise<{ id: string }>,
) {
  async function run(request: Request, venueId: string, id: string | null) {
    const { actorId } = await requireVenue(request, venueId, area)
    const body = await readBody(request, saveRequest(schema))
    return save({
      venueId,
      actorId,
      id,
      version: body.version ?? null,
      confirmedGuests: body.confirmedGuests ?? null,
      data: (body as { data: z.infer<T> }).data,
    })
  }

  return {
    create: (request: Request, { params }: VenueContext) =>
      respond(async () => run(request, (await params).venueId, null), 201),
    replace: (request: Request, { params }: ItemContext) =>
      respond(async () => {
        const { venueId, id } = await params
        return run(request, venueId, itemId(id))
      }),
  }
}

export function deleteRoute(kind: 'room' | 'table_type' | 'menu' | 'supply') {
  return (request: Request, { params }: ItemContext) =>
    respond(async () => {
      const { venueId, id } = await params
      const { actorId } = await requireVenue(request, venueId, 'setup')
      const { error } = await adminClient().rpc('delete_setup', {
        p_venue_id: venueId,
        p_actor_id: actorId,
        p_kind: kind,
        p_id: itemId(id),
      })
      check(error)
      return {}
    })
}
