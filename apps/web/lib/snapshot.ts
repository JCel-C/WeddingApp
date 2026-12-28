import 'server-only'
import { snapshotSchema } from '@repo/core'
import { adminClient } from './supabase'
import { check } from './venue-api'

/** A wedding as it is now. Check that the reader may see it first. */
export async function readSnapshot(weddingId: string) {
  const { data, error } = await adminClient().rpc('wedding_snapshot', { p_wedding_id: weddingId })
  check(error)
  // `stored` is what the database compares, so it must go back unchanged.
  return { stored: data, snapshot: snapshotSchema.parse(data) }
}
