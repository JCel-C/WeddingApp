// Creates a venue and emails its first admin an invitation. Run it with:
//   pnpm venue:create "Venue name" venue-slug admin@example.com [Time/Zone]
import { createVenueSchema } from '@repo/core'
import { invite } from '../lib/invitations'
import { adminClient } from '../lib/supabase'

async function main() {
  const [name, slug, adminEmail, timeZone = 'Africa/Johannesburg'] = process.argv.slice(2)
  const parsed = createVenueSchema.safeParse({ name, slug, adminEmail, timeZone })
  if (!parsed.success) {
    console.error('Usage: pnpm venue:create "Venue name" venue-slug admin@example.com [Time/Zone]')
    for (const issue of parsed.error.issues) console.error(`  ${issue.path.join('.')}: ${issue.message}`)
    return 1
  }

  const venue = parsed.data
  const { data: venueId, error } = await adminClient().rpc('create_venue', {
    p_name: venue.name,
    p_slug: venue.slug,
    p_time_zone: venue.timeZone,
  })
  if (error) {
    console.error(error.code === '23505' ? `The slug "${venue.slug}" is already in use.` : error.message)
    return 1
  }

  await invite({ venueId, venueName: venue.name, email: venue.adminEmail, actorId: null, role: 'admin' })
  console.log(`Created ${venue.name} and emailed an invitation to ${venue.adminEmail}.`)
  if (process.env.MAILPIT_URL) console.log(`Local emails arrive in the test inbox: ${process.env.MAILPIT_URL}`)
  return 0
}

process.exitCode = await main()
