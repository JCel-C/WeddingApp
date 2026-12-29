import 'server-only'
import { canManage, venueRoleSchema, type VenueArea } from '@repo/core'
import { notFound, redirect } from 'next/navigation'
import { cache } from 'react'
import { adminClient, sessionClient } from './supabase'

const readVenue = cache(async (slug: string) => {
  const client = await sessionClient()
  const { data } = await client.auth.getUser()
  if (!data.user) redirect('/sign-in')

  const { data: member, error } = await client
    .from('venue_members')
    .select('role, venues!inner (id, name, slug, time_zone)')
    .eq('user_id', data.user.id)
    .eq('venues.slug', slug)
    .maybeSingle()
  if (error) throw new Error('Could not read the venue')
  if (!member) notFound()
  return { client, user: data.user, role: venueRoleSchema.parse(member.role), venue: member.venues }
})

/** Every console page starts here. People without access to an area go to the dashboard. */
export async function venuePage(slug: string, area: VenueArea = 'weddings') {
  const page = await readVenue(slug)
  if (!canManage(page.role, area)) redirect(`/venue/${slug}`)
  return page
}

/** Email addresses by account ID. Check that the reader may see these people first. */
export async function emailsOf(userIds: string[]): Promise<Map<string, string>> {
  const { admin } = adminClient().auth
  const people = await Promise.all(userIds.map((id) => admin.getUserById(id)))
  return new Map(people.flatMap(({ data }) => (data.user?.email ? [[data.user.id, data.user.email]] : [])))
}
