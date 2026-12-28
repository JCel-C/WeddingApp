import 'server-only'
import { z } from 'zod'
import { ApiError, requireUser } from './api'

/** The signed-in person, if this is their own wedding. Venue staff are not enough. */
export async function requireCouple(request: Request, weddingId: string) {
  const { client, user } = await requireUser(request)
  const notFound = new ApiError(404, 'That wedding was not found.')
  if (!z.uuid().safeParse(weddingId).success) throw notFound

  const { data: member } = await client
    .from('wedding_members')
    .select('wedding_id')
    .eq('wedding_id', weddingId)
    .eq('user_id', user.id)
    .maybeSingle()
  if (!member) throw notFound
  return { p_wedding_id: weddingId, p_actor_id: user.id }
}

export function householdId(id: string) {
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, 'That household is no longer on your list.')
  return id
}
